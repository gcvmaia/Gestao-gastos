/** Extrai a mensagem de erro `{ erro }` de uma resposta da API (ou devolve vazio). */
export async function lerErro(res: Response): Promise<string> {
  try {
    const corpo = await res.json();
    return typeof corpo?.erro === "string" ? corpo.erro : "";
  } catch {
    return "";
  }
}
