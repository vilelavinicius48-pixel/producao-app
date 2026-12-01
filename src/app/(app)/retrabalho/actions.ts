"use server";

import { revalidatePath } from "next/cache";
import { requireGestor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function friendlyError(message: string): never {
  throw new Error(message.replace(/^.*ERROR:\s*/i, ""));
}

export async function reenviarSubloteRetrabalho(formData: FormData) {
  await requireGestor();
  const subloteId = String(formData.get("sublote_id") ?? "");
  const pecaRoteiroEtapaId = String(formData.get("peca_roteiro_etapa_id") ?? "");
  if (!pecaRoteiroEtapaId) throw new Error("Selecione a etapa pra onde reenviar");

  const supabase = await createClient();
  const { error } = await supabase.rpc("reenviar_sublote_retrabalho", {
    p_sublote_id: subloteId,
    p_peca_roteiro_etapa_id: pecaRoteiroEtapaId,
  });
  if (error) friendlyError(error.message);

  revalidatePath("/retrabalho");
}

export async function descartarSubloteRetrabalho(formData: FormData) {
  await requireGestor();
  const subloteId = String(formData.get("sublote_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("descartar_sublote_retrabalho", { p_sublote_id: subloteId });
  if (error) friendlyError(error.message);

  revalidatePath("/retrabalho");
}

export async function aceitarSubloteRetrabalho(formData: FormData) {
  const gestor = await requireGestor();
  const subloteId = String(formData.get("sublote_id") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("aceitar_sublote_retrabalho", {
    p_sublote_id: subloteId,
    p_gestor_id: gestor.id,
  });
  if (error) friendlyError(error.message);

  revalidatePath("/retrabalho");
}

export async function juntarSublotesRetrabalho(formData: FormData) {
  await requireGestor();
  const subloteOrigemId = String(formData.get("sublote_id") ?? "");
  const subloteDestinoId = String(formData.get("sublote_destino_id") ?? "");
  if (!subloteDestinoId) throw new Error("Selecione o sublote de destino");

  const supabase = await createClient();
  const { error } = await supabase.rpc("juntar_sublotes_retrabalho", {
    p_sublote_origem_id: subloteOrigemId,
    p_sublote_destino_id: subloteDestinoId,
  });
  if (error) friendlyError(error.message);

  revalidatePath("/retrabalho");
}
