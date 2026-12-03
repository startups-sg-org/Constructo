import { z } from "zod";

const REGEX_DECIMAL_4 = /^\d+(?:\.\d{1,4})?$/;
const REGEX_DECIMAL_2 = /^\d+(?:\.\d{1,2})?$/;

/**
 * Converte uma string decimal positiva com até 4 casas para inteiro em escala 10^-4
 * usando BigInt (sem aritmética de ponto flutuante).
 */
export function decimalParaEscala(valor: string, casas: number): bigint {
    const limpo = valor.trim();
    const match = /^(\d+)(?:\.(\d+))?$/.exec(limpo);
    if (!match) {
        throw new Error(`Valor decimal inválido: ${valor}`);
    }
    const [, inteiro, fracao = ""] = match;
    const fracaoAjustada = (fracao + "0".repeat(casas)).slice(0, casas);
    return BigInt(inteiro) * 10n ** BigInt(casas) + BigInt(fracaoAjustada);
}

export function compararDecimal4(a: string, b: string): number {
    const va = decimalParaEscala(a, 4);
    const vb = decimalParaEscala(b, 4);
    if (va < vb) return -1;
    if (va > vb) return 1;
    return 0;
}

export const quantidadeMedidaSchema = z
    .string()
    .trim()
    .refine((v) => REGEX_DECIMAL_4.test(v), "Informe um número com até 4 casas decimais.")
    .refine((v) => decimalParaEscala(v, 4) > 0n, "A quantidade medida deve ser maior que zero.");

export const valorGlosaSchema = z
    .string()
    .trim()
    .refine((v) => REGEX_DECIMAL_2.test(v), "Informe um valor com até 2 casas decimais.");

export const itemMedicaoLancamentoSchema = z.object({
    item_contratual_id: z.string().uuid(),
    quantidade_medida: quantidadeMedidaSchema,
    valor_glosa_item: valorGlosaSchema.default("0.00"),
});

export type ItemMedicaoLancamentoInput = z.infer<typeof itemMedicaoLancamentoSchema>;
