// Atualização do catálogo de imóveis a partir do XML do site (ImobiBrasil).
// Usada pela função importar-imoveis (à mão ou por agendamento) e pelo próprio
// agente, que atualiza o catálogo antes de responder quando ele está velho.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";
import { lerXmlImoveis } from "./imoveis_xml.ts";

export async function importarCatalogo(db: SupabaseClient): Promise<{ importados: number; desativados: number }> {
  const url = Deno.env.get("IMOVEIS_XML_URL");
  if (!url) throw new Error("Configure o segredo IMOVEIS_XML_URL");

  const resp = await fetch(url, { headers: { "User-Agent": "CocalAssistente/1.0" } });
  if (!resp.ok) throw new Error(`XML respondeu ${resp.status}`);
  const imoveis = lerXmlImoveis(await resp.text());

  // XML vazio ou ilegível: não desativa o catálogo inteiro por engano.
  if (imoveis.length === 0) throw new Error("Nenhum imóvel encontrado no XML");

  const agora = new Date().toISOString();
  for (let i = 0; i < imoveis.length; i += 200) {
    const lote = imoveis.slice(i, i + 200).map((im) => ({ ...im, ativo: true, atualizado_em: agora }));
    const { error } = await db.from("imoveis").upsert(lote, { onConflict: "codigo" });
    if (error) throw new Error(error.message);
  }
  const { error, count } = await db.from("imoveis").update({ ativo: false }, { count: "exact" })
    .eq("ativo", true).lt("atualizado_em", agora);
  if (error) throw new Error(error.message);
  return { importados: imoveis.length, desativados: count ?? 0 };
}

// O catálogo precisa ser atualizado se a última importação passou do limite (ou nunca houve).
export function catalogoVelho(ultimaImportacao: string | null, agora: number, maxHoras: number): boolean {
  if (!ultimaImportacao) return true;
  return agora - new Date(ultimaImportacao).getTime() > maxHoras * 3600_000;
}

const MAX_HORAS = Number(Deno.env.get("CATALOGO_MAX_HORAS") || "3");
const INTERVALO_TENTATIVAS_MS = 30 * 60_000;
let ultimaTentativa = 0;

// Chamada antes de o agente responder: se o catálogo estiver velho, baixa o XML de
// novo. Falhas não impedem a resposta (o agente segue com o catálogo que tem) e
// não são repetidas a cada mensagem: no máximo uma tentativa a cada 30 minutos.
export async function garantirCatalogoAtualizado(db: SupabaseClient): Promise<void> {
  const agora = Date.now();
  if (agora - ultimaTentativa < INTERVALO_TENTATIVAS_MS) return;
  try {
    const { data } = await db.from("imoveis").select("atualizado_em")
      .order("atualizado_em", { ascending: false }).limit(1);
    if (!catalogoVelho(data?.[0]?.atualizado_em ?? null, agora, MAX_HORAS)) return;
    ultimaTentativa = agora;
    console.log("catálogo atualizado pelo agente", await importarCatalogo(db));
  } catch (err) {
    ultimaTentativa = agora;
    console.error("não consegui atualizar o catálogo:", err);
  }
}
