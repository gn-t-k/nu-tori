import { SignJWT } from "jose";
import { generateRecordId } from "../../../domain/record-id";
import { chatGptSigningKey } from "./chat-gpt-signing-key";
import { pluginOrigin } from "./create-plugin-browser";
import { pluginClientDocuments } from "./plugin-client-documents";

export const signChatGptAssertion = async (): Promise<Record<string, string>> => {
  const { privateKey, publicJwk } = await chatGptSigningKey;
  return {
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    client_assertion: await new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: publicJwk.kid })
      .setIssuer(pluginClientDocuments.chatGpt.client_id)
      .setSubject(pluginClientDocuments.chatGpt.client_id)
      .setAudience(`${pluginOrigin}/plugin/auth/oauth2/token`)
      .setJti(generateRecordId())
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(privateKey),
  };
};
