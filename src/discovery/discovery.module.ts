import { Module } from "@nestjs/common";
import { RouteScanner } from "./routes/route-discovery";

@Module({
  providers: [RouteScanner],
  exports: [RouteScanner],
})
export class SdkDiscoveryModule {}
