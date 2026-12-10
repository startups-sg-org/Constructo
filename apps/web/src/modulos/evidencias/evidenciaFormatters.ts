export function formatarDataCaptura(valor: string): string {
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return "Data não informada";

    const dd = String(data.getDate()).padStart(2, "0");
    const mm = String(data.getMonth() + 1).padStart(2, "0");
    const yyyy = data.getFullYear();
    const hh = String(data.getHours()).padStart(2, "0");
    const min = String(data.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}
