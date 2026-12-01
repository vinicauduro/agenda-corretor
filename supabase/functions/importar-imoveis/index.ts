// Copia os imóveis do XML do site (ImobiBrasil) para a tabela public.imoveis.
// Pode ser chamada à mão (Test) ou por um agendamento; além disso, o agente do
// WhatsApp atualiza o catálogo sozinho quando ele passa de 3 horas sem atualizar.
// Imóvel que saiu do XML fica com ativo = false.
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { importarCatalogo } from "../_shared/catalogo.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async () => {
  try {
    return Response.json(await importarCatalogo(db));
  } catch (err) {
    return Response.json({ erro: (err as Error).message }, { status: 500 });
  }
});
