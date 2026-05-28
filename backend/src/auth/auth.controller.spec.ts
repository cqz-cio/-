import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../app.module";

const request = require("supertest");

describe("AuthController", () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix("api");
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it("supports register, login, and current user lookup", async () => {
    const email = `auth-check-${Date.now()}@example.com`;

    const registerResponse = await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({
        email,
        password: "StrongPass123",
        name: "Auth Check",
      })
      .expect(201);

    expect(registerResponse.body).toMatchObject({
      tokenType: "Bearer",
      user: {
        email,
        name: "Auth Check",
        status: "active",
      },
    });
    expect(registerResponse.body.accessToken).toEqual(expect.any(String));
    expect(registerResponse.body.user.passwordHash).toBeUndefined();

    const loginResponse = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({
        email,
        password: "StrongPass123",
      })
      .expect(201);

    expect(loginResponse.body.accessToken).toEqual(expect.any(String));

    const meResponse = await request(app.getHttpServer())
      .get("/api/me")
      .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
      .expect(200);

    expect(meResponse.body).toMatchObject({
      email,
      name: "Auth Check",
      status: "active",
    });
  });

  it("rejects current user lookup without a bearer token", async () => {
    await request(app.getHttpServer()).get("/api/me").expect(401);
  });
});
