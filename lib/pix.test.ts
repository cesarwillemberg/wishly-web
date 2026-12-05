import assert from "node:assert/strict";
import test from "node:test";

import { crc16, formatPixKey, looksLikeCpf, pixPayload, pixText } from "./pix.ts";

test("crc16 is CRC-16/CCITT-FALSE", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("the static BR Code matches the Banco Central's example", () => {
  assert.equal(
    pixPayload({
      key: "123e4567-e12b-12d1-a456-426655440000",
      name: "Fulano de Tal",
      city: "BRASILIA",
    }),
    "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
  );
});

test("names and cities lose accents and are cut to the BR Code limits", () => {
  assert.equal(pixText("João da Conceição Ferreira Lima", 25), "Joao da Conceicao Ferreir");
  assert.equal(pixText("  São   Paulo ", 15), "Sao Paulo");
  assert.equal(pixPayload({ key: "a@b.co", name: "", city: "X" }), null);
});

test("keys are shown in their usual form", () => {
  assert.equal(formatPixKey("52998224725", "cpf"), "529.982.247-25");
  assert.equal(formatPixKey("11222333000181", "cnpj"), "11.222.333/0001-81");
  assert.equal(formatPixKey("+5551999998888", "phone"), "+55 (51) 99999-8888");
  assert.equal(looksLikeCpf("529.982.247-25"), true);
  assert.equal(looksLikeCpf("(51) 99999-8888"), false);
});
