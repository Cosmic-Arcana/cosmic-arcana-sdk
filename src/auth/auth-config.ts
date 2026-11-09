import { Injectable } from "@nestjs/common";

@Injectable()
export class AuthConfig {

    constructor(issuer, audience){
        this.issuer = issuer;
        this.audience = audience
    }

}