/** CPF rules. The API checks the same digits again; this is for early feedback while typing. */

export function cpfDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 11);
}

export function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, "");
  if (cpf.length !== 11 || cpf === cpf[0]?.repeat(11)) return false;
  for (const size of [9, 10]) {
    let total = 0;
    for (let index = 0; index < size; index += 1) {
      total += Number(cpf[index]) * (size + 1 - index);
    }
    if (((total * 10) % 11) % 10 !== Number(cpf[size])) return false;
  }
  return true;
}

/** `000.000.000-00` as the person types. */
export function formatCpf(value: string): string {
  const digits = cpfDigits(value);
  const parts = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)];
  const head = parts.filter(Boolean).join(".");
  return digits.length > 9 ? `${head}-${digits.slice(9)}` : head;
}
