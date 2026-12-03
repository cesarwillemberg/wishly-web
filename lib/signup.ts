/** Sign-up form: fields, step rules and the request body. The API repeats every rule and decides. */
import { isValidCpf } from "./cpf.ts";
import { cepDigits } from "./cep.ts";
import { newPasswordError } from "./password-policy.ts";

export type SignupForm = {
  country: string;
  fullName: string;
  email: string;
  birthDate: string;
  gender: string;
  cpf: string;
  postalCode: string;
  state: string;
  city: string;
  district: string;
  street: string;
  number: string;
  complement: string;
  password: string;
  confirm: string;
  acceptTerms: boolean;
  acceptPrivacy: boolean;
};

export type SignupErrors = Partial<Record<keyof SignupForm, string>>;

export const EMPTY_SIGNUP: SignupForm = {
  country: "BR",
  fullName: "",
  email: "",
  birthDate: "",
  gender: "",
  cpf: "",
  postalCode: "",
  state: "",
  city: "",
  district: "",
  street: "",
  number: "",
  complement: "",
  password: "",
  confirm: "",
  acceptTerms: false,
  acceptPrivacy: false,
};

export const SIGNUP_STEPS = [
  { id: "personal", label: "Dados pessoais" },
  { id: "address", label: "Endereço" },
  { id: "security", label: "Segurança" },
] as const;

export const GENDERS = [
  { value: "feminino", label: "Feminino" },
  { value: "masculino", label: "Masculino" },
  { value: "outro", label: "Outro" },
] as const;

export const MIN_AGE = 13;
export const MIN_BIRTH_YEAR = 1900;

export const BR_STATES = [
  ["AC", "Acre"],
  ["AL", "Alagoas"],
  ["AP", "Amapá"],
  ["AM", "Amazonas"],
  ["BA", "Bahia"],
  ["CE", "Ceará"],
  ["DF", "Distrito Federal"],
  ["ES", "Espírito Santo"],
  ["GO", "Goiás"],
  ["MA", "Maranhão"],
  ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"],
  ["MG", "Minas Gerais"],
  ["PA", "Pará"],
  ["PB", "Paraíba"],
  ["PR", "Paraná"],
  ["PE", "Pernambuco"],
  ["PI", "Piauí"],
  ["RJ", "Rio de Janeiro"],
  ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"],
  ["RR", "Roraima"],
  ["SC", "Santa Catarina"],
  ["SP", "São Paulo"],
  ["SE", "Sergipe"],
  ["TO", "Tocantins"],
] as const;

export const COUNTRIES = [
  ["BR", "Brasil"],
  ["AR", "Argentina"],
  ["AU", "Austrália"],
  ["BO", "Bolívia"],
  ["CA", "Canadá"],
  ["CL", "Chile"],
  ["CN", "China"],
  ["CO", "Colômbia"],
  ["DE", "Alemanha"],
  ["EC", "Equador"],
  ["ES", "Espanha"],
  ["US", "Estados Unidos"],
  ["FR", "França"],
  ["GB", "Reino Unido"],
  ["IE", "Irlanda"],
  ["IN", "Índia"],
  ["IT", "Itália"],
  ["JP", "Japão"],
  ["MX", "México"],
  ["NL", "Países Baixos"],
  ["PE", "Peru"],
  ["PT", "Portugal"],
  ["PY", "Paraguai"],
  ["UY", "Uruguai"],
  ["VE", "Venezuela"],
] as const;

export function isBrazil(form: Pick<SignupForm, "country">): boolean {
  return form.country === "BR";
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function squash(value: string): string {
  return value.split(/\s+/).filter(Boolean).join(" ");
}

export function ageOn(birthDate: string, today: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const born = new Date(Date.UTC(year, month - 1, day));
  if (
    born.getUTCFullYear() !== year ||
    born.getUTCMonth() !== month - 1 ||
    born.getUTCDate() !== day
  ) {
    return null;
  }
  const nowYear = today.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() + 1 < month ||
    (today.getUTCMonth() + 1 === month && today.getUTCDate() < day);
  return nowYear - year - (beforeBirthday ? 1 : 0);
}

export function birthDateError(value: string, today: Date): string | null {
  if (!value) return "Informe a data de nascimento.";
  const age = ageOn(value, today);
  const year = Number(value.slice(0, 4));
  if (age === null) return "Informe uma data de nascimento válida.";
  if (year < MIN_BIRTH_YEAR || age < 0) return "Informe uma data de nascimento válida.";
  if (age < MIN_AGE) return `É preciso ter pelo menos ${MIN_AGE} anos para criar uma conta.`;
  return null;
}

export function fullNameError(value: string): string | null {
  const name = squash(value);
  if (!name) return "Informe o seu nome completo.";
  const parts = name.split(" ");
  if (parts.length < 2 || (parts[0] ?? "").length < 2 || (parts[1] ?? "").length < 2) {
    return "Informe nome e sobrenome.";
  }
  if (name.length > 120) return "O nome pode ter no máximo 120 caracteres.";
  return null;
}

export function validatePersonal(form: SignupForm, today = new Date()): SignupErrors {
  const errors: SignupErrors = {};
  if (!form.country) errors.country = "Escolha o país.";
  const name = fullNameError(form.fullName);
  if (name) errors.fullName = name;
  const email = form.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) errors.email = "Informe um e-mail válido.";
  const birth = birthDateError(form.birthDate, today);
  if (birth) errors.birthDate = birth;
  if (!form.gender) errors.gender = "Escolha uma opção de gênero.";
  if (isBrazil(form) && !isValidCpf(form.cpf)) errors.cpf = "Informe um CPF válido.";
  return errors;
}

export function validateAddress(form: SignupForm): SignupErrors {
  const errors: SignupErrors = {};
  if (isBrazil(form)) {
    if (cepDigits(form.postalCode).length !== 8)
      errors.postalCode = "Informe um CEP com 8 números.";
    if (!BR_STATES.some(([code]) => code === form.state)) errors.state = "Escolha o estado.";
    if (!squash(form.district)) errors.district = "Informe o bairro.";
  } else {
    if (!squash(form.postalCode)) errors.postalCode = "Informe o código postal.";
    if (!squash(form.state)) errors.state = "Informe o estado ou a região.";
  }
  if (!squash(form.city)) errors.city = "Informe a cidade.";
  if (!squash(form.street)) errors.street = "Informe a rua.";
  if (!squash(form.number)) errors.number = "Informe o número.";
  return errors;
}

export function validateSecurity(form: SignupForm): SignupErrors {
  const errors: SignupErrors = {};
  const password = newPasswordError(form.password, form.email);
  if (password) errors.password = password;
  if (!form.confirm) errors.confirm = "Repita a senha.";
  else if (form.confirm !== form.password) errors.confirm = "As senhas não são iguais.";
  if (!form.acceptTerms) errors.acceptTerms = "Aceite os Termos de Uso para continuar.";
  if (!form.acceptPrivacy)
    errors.acceptPrivacy = "Aceite a Política de Privacidade para continuar.";
  return errors;
}

export const STEP_VALIDATORS = [validatePersonal, validateAddress, validateSecurity] as const;

/** The step that holds a field, so a server error can send the person back to it. */
export function stepOfField(field: keyof SignupForm): number {
  if (["country", "fullName", "email", "birthDate", "gender", "cpf"].includes(field)) return 0;
  if (["password", "confirm", "acceptTerms", "acceptPrivacy"].includes(field)) return 2;
  return 1;
}

/** The body for `/api/auth/register`; the server adds the legal versions. */
export function signupBody(form: SignupForm): Record<string, string | boolean | null> {
  const brazil = isBrazil(form);
  return {
    email: form.email.trim().toLowerCase(),
    password: form.password,
    full_name: squash(form.fullName),
    birth_date: form.birthDate,
    gender: form.gender,
    cpf: brazil ? form.cpf.replace(/\D/g, "") : null,
    country: form.country,
    postal_code: brazil ? cepDigits(form.postalCode) : squash(form.postalCode),
    state: brazil ? form.state : squash(form.state),
    city: squash(form.city),
    district: squash(form.district) || null,
    street: squash(form.street),
    number: squash(form.number),
    complement: squash(form.complement) || null,
    accept_terms: form.acceptTerms,
    accept_privacy: form.acceptPrivacy,
  };
}
