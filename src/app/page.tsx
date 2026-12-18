import Image from "next/image";
import Link from "next/link";
import { WHATSAPP_URL } from "@/lib/contact";
import {
  Package,
  TrendingUp,
  BarChart2,
  ShoppingBag,
  ClipboardList,
  ChefHat,
  PieChart,
  CheckCircle,
  ArrowRight,
  ChevronRight,
} from "lucide-react";

export const metadata = {
  title: "LitoSaas — Vendas, Estoque e Lucro em um só lugar",
  description:
    "Comandas, vendas, estoque, ficha técnica e CMV em um só sistema. Para restaurantes, lanchonetes e pequenos comércios saberem quanto realmente lucram.",
};

const BENEFITS = [
  {
    icon: ClipboardList,
    title: "Comandas e vendas em aberto",
    desc: "Identifique a venda por mesa ou nome do cliente, acrescente itens durante o atendimento e feche só no final, com gorjeta se quiser.",
  },
  {
    icon: ChefHat,
    title: "Ficha técnica que baixa a matéria-prima",
    desc: "Vendeu uma pizza? O sistema desconta a farinha e o queijo do estoque, nas medidas que você usa (g, kg, ml, L).",
  },
  {
    icon: PieChart,
    title: "CMV e margem sob controle",
    desc: "Veja quanto custou o que você vendeu e quais produtos estão com o custo alto demais, para ajustar o preço a tempo.",
  },
  {
    icon: Package,
    title: "Estoque sem surpresas",
    desc: "Alertas quando algo está acabando e controle de entradas e saídas. Produtos feitos na hora não precisam de estoque.",
  },
  {
    icon: TrendingUp,
    title: "Lucro de cada venda",
    desc: "O sistema calcula o lucro automaticamente, por produto, por mês e por forma de pagamento. Sem planilha.",
  },
  {
    icon: BarChart2,
    title: "Dashboard e relatórios",
    desc: "Vendas do dia, produtos mais vendidos e exportação para CSV e Excel, tudo em tempo real.",
  },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Cadastre seus produtos", desc: "Nome, custo, preço de venda e estoque. Para pratos e lanches, monte a ficha técnica com a matéria-prima." },
  { step: "02", title: "Abra a venda", desc: "Identifique por mesa ou cliente, acrescente os itens e deixe em aberto até o cliente pagar." },
  { step: "03", title: "Receba e feche", desc: "Escolha a forma de pagamento. O estoque e a matéria-prima já foram descontados automaticamente." },
  { step: "04", title: "Veja seu lucro e seu CMV", desc: "Acompanhe faturamento, custo e margem por produto, por período e por forma de pagamento." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white">
      {/* ─── NAVBAR ─────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#0a0f1e]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Image src="/logo.png" alt="" width={28} height={28} className="w-7 h-7" />
            LitoSaas
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <a href="#beneficios" className="hover:text-white transition-colors">Benefícios</a>
            <a href="#como-funciona" className="hover:text-white transition-colors">Como funciona</a>
            <Link href="/pricing" className="hover:text-white transition-colors">Planos</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-slate-300 hover:text-white transition-colors">
              Entrar
            </Link>
            <Link
              href="/register"
              className="text-sm bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg font-semibold transition-colors"
            >
              Testar grátis
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── HERO ───────────────────────────────────── */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-400 bg-blue-400/10 border border-blue-400/20 rounded-full px-4 py-2 mb-6">
            <ShoppingBag className="w-3.5 h-3.5" />
            Para restaurantes, lanchonetes e pequenos comércios
          </div>
          <h1 className="text-4xl md:text-6xl font-black leading-tight mb-6 tracking-tight">
            Venda, controle o estoque e saiba{" "}
            <span className="text-blue-400">quanto você realmente lucra</span>
          </h1>
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Comandas, estoque, ficha técnica e CMV em um só lugar. Sem planilhas e sem
            bagunça: cada venda já desconta o estoque e mostra o seu lucro em tempo real.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/register"
              className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl font-bold text-base transition-colors"
            >
              Testar grátis
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="flex items-center justify-center gap-2 border border-white/10 hover:border-white/30 text-slate-300 hover:text-white px-8 py-4 rounded-xl font-semibold text-base transition-all"
            >
              Ver planos
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <p className="text-slate-500 text-sm mt-5">
            30 dias grátis · Sem cartão de crédito
          </p>
        </div>
      </section>

      {/* ─── BENEFÍCIOS ─────────────────────────────── */}
      <section id="beneficios" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-black mb-4">
              Por que usar o LitoSaas?
            </h2>
            <p className="text-slate-400 text-lg max-w-xl mx-auto">
              Pensado para a rotina de quem vende todo dia e precisa saber se está ganhando dinheiro.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white/3 border border-white/8 rounded-2xl p-6 hover:border-blue-600/30 transition-all"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-600/15 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <h3 className="font-bold text-white text-base mb-2">{title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── COMO FUNCIONA ──────────────────────────── */}
      <section id="como-funciona" className="py-20 px-6 bg-white/2">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-black mb-4">
              Simples de usar desde o primeiro dia
            </h2>
            <p className="text-slate-400 text-lg">
              Comece a vender e controlar seu estoque em menos de 10 minutos.
            </p>
          </div>
          <div className="space-y-6">
            {HOW_IT_WORKS.map(({ step, title, desc }, i) => (
              <div key={step} className="flex gap-6 items-start">
                <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-600/30 flex items-center justify-center flex-shrink-0">
                  <span className="text-blue-400 font-black text-sm">{step}</span>
                </div>
                <div className="flex-1 border-b border-white/5 pb-6" style={{ borderBottomWidth: i < HOW_IT_WORKS.length - 1 ? 1 : 0 }}>
                  <h3 className="font-bold text-white text-base mb-1">{title}</h3>
                  <p className="text-slate-400 text-sm">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA FINAL ──────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <div className="bg-gradient-to-br from-blue-600/20 to-blue-900/10 border border-blue-600/30 rounded-3xl p-12">
            <h2 className="text-3xl md:text-4xl font-black mb-4">
              Pronto para organizar seu negócio?
            </h2>
            <p className="text-slate-400 mb-8 text-lg">
              Teste grátis por 30 dias. Sem cartão de crédito.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/register"
                className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl font-bold text-base transition-colors"
              >
                Testar 30 dias grátis
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/pricing"
                className="flex items-center justify-center gap-2 border border-white/15 hover:border-white/30 text-slate-300 hover:text-white px-8 py-4 rounded-xl font-semibold text-base transition-all"
              >
                Ver planos
              </Link>
            </div>
            <div className="flex items-center justify-center gap-6 mt-8 text-slate-500 text-sm">
              {["30 dias grátis", "Sem cartão de crédito", "Cancele quando quiser"].map((item) => (
                <div key={item} className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─────────────────────────────────── */}
      <footer className="border-t border-white/5 py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" title="Fale conosco no WhatsApp" className="flex items-center gap-2 font-bold text-slate-400 hover:text-white transition-colors">
            <Image src="/litocode-logo.png" alt="LitoCode" width={192} height={40} className="h-10 w-auto" />
          </a>
          <p className="text-slate-600 text-sm">
            © {new Date().getFullYear()} LitoCode · Sistemas e apps sob medida
          </p>
          <div className="flex gap-4 text-sm text-slate-500">
            <Link href="/login" className="hover:text-white transition-colors">Entrar</Link>
            <Link href="/register" className="hover:text-white transition-colors">Cadastrar</Link>
            <Link href="/pricing" className="hover:text-white transition-colors">Planos</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
