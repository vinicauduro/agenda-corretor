import { assertEquals } from "jsr:@std/assert@1.0.13";
import { catalogoVelho } from "./catalogo.ts";

Deno.test("catálogo velho: mais de 3 horas sem importar, ou nunca importado", () => {
  const agora = Date.parse("2026-12-01T15:00:00Z");
  assertEquals(catalogoVelho(null, agora, 3), true);
  assertEquals(catalogoVelho("2026-12-01T13:00:00Z", agora, 3), false);
  assertEquals(catalogoVelho("2026-12-01T11:30:00Z", agora, 3), true);
  assertEquals(catalogoVelho("2026-10-28T11:47:00Z", agora, 3), true);
});
