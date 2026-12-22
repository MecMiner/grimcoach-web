import Link from 'next/link';
import { ArrowLeft, FileText, Lock, ShieldCheck, Users } from 'lucide-react';
import Logo from '@/components/Logo';

export const metadata = {
  title: 'Termos de Licença e Privacidade — GrimCoach',
  description:
    'Termos de licença, privacidade (LGPD) e diretrizes éticas do estudo científico GrimCoach.',
};

export default function TermosPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo showSubtitle={false} />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#4F46E5] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao início</span>
          </Link>
        </div>
      </header>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-10 shadow-xs space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-xs font-bold text-[#4F46E5]">
            <FileText className="w-3.5 h-3.5" />
            <span>Licença & Privacidade • Versão 1.0 (2026)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
            Termos de Licença, Uso e Política de Privacidade
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Este documento estabelece as condições de uso, licença e proteção de dados (LGPD — Lei
            nº 13.709/2018) aplicáveis ao portal web e ao aplicativo mobile do ecossistema{' '}
            <strong>GrimCoach</strong>.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-10 shadow-xs space-y-8 text-sm text-slate-600 leading-relaxed">
          <section className="space-y-2.5">
            <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#4F46E5]" />
              <span>1. Finalidade e Natureza do Estudo Anônimo</span>
            </h2>
            <p>
              O <strong>GrimCoach</strong> é uma plataforma tecnológica e de pesquisa voltada à
              habilitação socioemocional e ao treinamento de reconhecimento e expressão facial para
              pessoas no Transtorno do Espectro Autista (TEA), fundamentada no{' '}
              <em>Facial Action Coding System (FACS)</em>.
            </p>
            <p>
              Todo o acompanhamento clínico (pré-teste, sessões das fases 1 a 9 e pós-teste na Fase
              10) é conduzido como um <strong>estudo anônimo</strong>. As crianças participantes{' '}
              <strong>não devem ser cadastradas pelo nome civil completo</strong>: utiliza-se
              exclusivamente um <strong>apelido ou numeração</strong> associado a um{' '}
              <strong>código anônimo</strong> gerado automaticamente no formato{' '}
              <code className="font-mono font-bold text-[#0F172A] bg-slate-100 px-1.5 py-0.5 rounded">
                GRIM-XXXX
              </code>
              .
            </p>
          </section>

          <section className="space-y-2.5 pt-6 border-t border-slate-100">
            <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#10B981]" />
              <span>2. Contas de Acesso e Responsabilidades</span>
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Contas de Família:</strong> criadas livremente no portal por adultos
                responsáveis para vincular perfis via código <code className="font-mono">GRIM-XXXX</code>{' '}
                e acompanhar a evolução entre o pré-teste, os treinos e o pós-teste.
              </li>
              <li>
                <strong>Contas de Especialistas:</strong> criadas exclusivamente pela administração
                do projeto, com acesso restrito à auditoria científica FACS e aos indicadores
                anonimizados de pesquisa.
              </li>
              <li>
                <strong>Voluntários de Expressões:</strong> acessam apenas os próprios recortes
                faciais por meio da chave única enviada por e-mail (<code className="font-mono">access_key</code>)
                para autorizar ou descartar imagens antes da auditoria.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 pt-6 border-t border-slate-100">
            <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#F97316]" />
              <span>3. Privacidade de Imagens, Vídeos e Dados Biométricos</span>
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Processamento local no aplicativo mobile:</strong> durante as fases com
                câmera no aplicativo Android, a análise facial (MediaPipe FACS) ocorre em tempo real
                no próprio dispositivo; imagens da câmera da criança não são enviadas nem armazenadas
                em servidor.
              </li>
              <li>
                <strong>Vídeos enviados voluntariamente no portal web:</strong> os recortes faciais
                extraídos recebem um código anônimo (<code className="font-mono">VOL-XXXXXXXX</code>),
                sem exposição do e-mail do voluntário no aplicativo ou no painel de curadoria. O
                voluntário pode descartar qualquer recorte antes de sua publicação.
              </li>
              <li>
                <strong>Segurança técnica:</strong> todas as comunicações utilizam HTTPS, sessões
                autenticadas são armazenadas em cookies <code className="font-mono">HttpOnly</code>{' '}
                assinados e as senhas são protegidas com hash criptográfico forte.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 pt-6 border-t border-slate-100">
            <h2 className="text-lg font-extrabold text-[#0F172A]">
              4. Licença de Uso e Direitos do Titular (LGPD)
            </h2>
            <p>
              O acesso ao aplicativo e ao portal é concedido de forma gratuita e não exclusiva para
              fins educacionais, terapêuticos e de pesquisa científica vinculada ao projeto GrimCoach.
              É vedada a redistribuição comercial, engenharia reversa ou reutilização não autorizada
              do banco de imagens faciais.
            </p>
            <p>
              Em conformidade com a LGPD, qualquer titular ou responsável pode solicitar esclarecimentos,
              revogação de consentimento ou exclusão de seus registros entrando em contato com a
              coordenação do projeto GrimCoach.
            </p>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <Link
            href="/"
            className="font-bold text-slate-500 hover:text-[#0F172A] transition-colors"
          >
            ← Voltar para a página inicial
          </Link>
          <Link
            href="/cadastro"
            className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold transition-all"
          >
            Criar Conta
          </Link>
        </div>
      </article>
    </main>
  );
}
