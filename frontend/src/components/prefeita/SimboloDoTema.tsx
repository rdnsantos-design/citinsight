import React from 'react';
import {
  Apple,
  Baby,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  CloudLightning,
  Droplets,
  GraduationCap,
  Heart,
  Home,
  Landmark,
  Laptop,
  Leaf,
  PlugZap,
  Recycle,
  Shield,
  ShieldAlert,
  Signal,
  Stethoscope,
  Store,
  Syringe,
  Tent,
  Theater,
  Trees,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';

// O primeiro que combina com o nome do assunto vence.
const POR_ASSUNTO: ReadonlyArray<[RegExp, LucideIcon]> = [
  [/situação de rua/i, Tent],
  [/risco|desastre|ameaças naturais/i, CloudLightning],
  [/energia|elétrica/i, PlugZap],
  [/suicídio/i, Heart],
  [/obesidade|alimentar/i, Apple],
  [/creche|pré-escola|infantil|crianças até/i, Baby],
  [/alfabetiza/i, BookOpen],
  [/vacina|poliomielite/i, Syringe],
  [/trânsito|transporte|automóve/i, Car],
  [/praças|parques|vegeta/i, Trees],
  [/abrir empresa/i, Store],
  [/sinal de celular|5g|4g|telefonia|internet|zona branca/i, Signal],
  [/feminicídio/i, ShieldAlert],
  [/resíduo|lixo|recicl/i, Recycle],
];

const POR_PASTA: Record<string, LucideIcon> = {
  CAJ: Droplets,
  SED: GraduationCap,
  SES: Stethoscope,
  SAS: Users,
  SAMA: Leaf,
  SEHAB: Home,
  SEINFRA: Building2,
  SEPROT: Shield,
  SEPUR: Trees,
  SDE: Briefcase,
  SEFAZ: Landmark,
  SITEC: Laptop,
  SECULT: Theater,
  SESPORTE: Trophy,
  DETRANS: Car,
};

/** Símbolo do assunto. É só apoio visual: o nome vem sempre escrito ao lado. */
export const SimboloDoTema: React.FC<{ nome: string; pastaSigla: string; className?: string }> = ({
  nome,
  pastaSigla,
  className = 'w-6 h-6',
}) => {
  const Icone = POR_ASSUNTO.find(([regra]) => regra.test(nome))?.[1] ?? POR_PASTA[pastaSigla] ?? Building2;
  return <Icone className={className} strokeWidth={1.7} aria-hidden="true" />;
};
