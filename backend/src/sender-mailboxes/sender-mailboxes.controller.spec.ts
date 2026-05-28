import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../app.module";
import { PrismaService } from "../prisma/prisma.service";
import { SMTP_TRANSPORT_FACTORY } from "./smtp-tester.service";

const request = require("supertest");

describe("SenderMailboxesController", () => {
  let app: INestApplication;
  let token: string;
  const originalAuthRepository = process.env.AUTH_REPOSITORY;
  const originalSenderRepository = process.env.SENDER_MAILBOX_REPOSITORY;

  beforeEach(async () => {
    process.env.AUTH_REPOSITORY = "memory";
    process.env.SENDER_MAILBOX_REPOSITORY = "memory";

    const transporter = {
      verify: jest.fn().mockResolvedValue(true),
      sendMail: jest.fn().mockResolvedValue({ messageId: "test-message" }),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: jest.fn(),
        $disconnect: jest.fn(),
      })
      .overrideProvider(SMTP_TRANSPORT_FACTORY)
      .useValue(jest.fn().mockReturnValue(transporter))
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix("api");
    await app.init();

    const auth = await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({
        email: `mailbox-${Date.now()}@example.com`,
        password: "StrongPass123",
        name: "Mailbox User",
      })
      .expect(201);

    token = auth.body.accessToken;
  });

  afterEach(async () => {
    await app.close();

    if (originalAuthRepository === undefined) {
      delete process.env.AUTH_REPOSITORY;
    } else {
      process.env.AUTH_REPOSITORY = originalAuthRepository;
    }

    if (originalSenderRepository === undefined) {
      delete process.env.SENDER_MAILBOX_REPOSITORY;
    } else {
      process.env.SENDER_MAILBOX_REPOSITORY = originalSenderRepository;
    }
  });

  it("tests, creates, and lists sender mailboxes for the current user", async () => {
    const payload = {
      email: "marketing@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 465,
      encryption: "SSL",
      smtpUsername: "marketing@example.com",
      smtpPassword: "secret",
      senderName: "Marketing",
      replyTo: "sales@example.com",
      dailyLimit: 100,
      sendIntervalSeconds: 60,
      testTo: "test@example.com",
    };

    await request(app.getHttpServer())
      .post("/api/sender-mailboxes/test")
      .set("Authorization", `Bearer ${token}`)
      .send(payload)
      .expect(201)
      .expect(({ body }: { body: { verified: boolean } }) => {
        expect(body.verified).toBe(true);
      });

    const createResponse = await request(app.getHttpServer())
      .post("/api/sender-mailboxes")
      .set("Authorization", `Bearer ${token}`)
      .send(payload)
      .expect(201);

    expect(createResponse.body).toMatchObject({
      email: "marketing@example.com",
      status: "verified",
      dailyLimit: 100,
    });
    expect(createResponse.body.smtpPassword).toBeUndefined();
    expect(createResponse.body.smtpPasswordEncrypted).toBeUndefined();

    const listResponse = await request(app.getHttpServer())
      .get("/api/sender-mailboxes")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(listResponse.body).toHaveLength(1);
    expect(listResponse.body[0]).toMatchObject({
      email: "marketing@example.com",
      status: "verified",
    });
  });
});
