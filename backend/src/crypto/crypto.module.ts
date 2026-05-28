import { Global, Module } from "@nestjs/common";
import { SECRET_CRYPTO_KEY, SecretCryptoService } from "./secret-crypto.service";

@Global()
@Module({
  providers: [
    SecretCryptoService,
    {
      provide: SECRET_CRYPTO_KEY,
      useFactory: () => process.env.SMTP_SECRET_KEY ?? "dev-secret-change-me",
    },
  ],
  exports: [SecretCryptoService],
})
export class CryptoModule {}
