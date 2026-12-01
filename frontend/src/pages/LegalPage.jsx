import { Link, useNavigate } from 'react-router-dom'
import { FaArrowLeft, FaShieldAlt, FaFileContract, FaSyncAlt, FaCar } from 'react-icons/fa'
import Breadcrumb from '../components/Breadcrumb'
import './LegalPage.css'

const CONTENT = {
  trocas: {
    eyebrow: 'Direitos do Consumidor (CDC)',
    title: 'Política de Trocas, Devoluções e Garantia',
    breadcrumb: 'Política de Troca e Garantia',
    icon: FaSyncAlt,
    updatedAt: 'Dezembro de 2026',
    sections: [
      {
        heading: '1. Direito de Arrependimento (7 dias corridos)',
        body: 'Conforme o artigo 49 do Código de Defesa do Consumidor (Lei nº 8.078/1990), compras realizadas pela loja online podem ser devolvidas em até 7 (sete) dias corridos a partir da data do recebimento, sem custos adicionais, desde que a peça não tenha sido instalada, utilizada ou danificada e acompanhe a embalagem original e nota fiscal.',
      },
      {
        heading: '2. Garantia Legal e de Fabricante',
        body: 'Todas as autopeças comercializadas pela GuinaCar Autopeças possuem garantia legal mínima de 90 (noventa) dias contra defeitos de fabricação, podendo se estender conforme a cobertura oficial do fabricante (ex.: 6, 12 ou 24 meses em baterias, amortecedores e linhas OEM). A instalação deve ser realizada por profissional qualificado.',
      },
      {
        heading: '3. Peça Incompatível ou Avaria no Transporte',
        body: 'Caso identifique avaria na embalagem no ato da entrega ou receba uma peça divergente do pedido, entre em contato imediatamente pelo WhatsApp (11) 99815-8461 ou pela Central de Ajuda informando o número do pedido e fotos do produto. Providenciaremos a logística reversa e o reenvio prioritário ou estorno integral.',
      },
      {
        heading: '4. Prazos de Estorno e Reembolso',
        body: 'Após o recebimento e conferência técnica da peça em nosso centro de distribuição em Barueri/SP (prazo de até 3 dias úteis), o reembolso é processado automaticamente: via PIX em até 24 horas úteis, via boleto por transferência bancária em até 3 dias úteis, ou estorno na fatura do cartão de crédito conforme o ciclo da operadora.',
      },
    ],
  },
  privacidade: {
    eyebrow: 'LGPD — Lei nº 13.709/2018',
    title: 'Política de Privacidade e Proteção de Dados',
    breadcrumb: 'Política de Privacidade',
    icon: FaShieldAlt,
    updatedAt: 'Dezembro de 2026',
    sections: [
      {
        heading: '1. Controlador dos Dados',
        body: 'A GuinaCar Autopeças, inscrita no CNPJ nº 24.642.205/0001-39, sediada na Rua Iguape, 7, Jardim Maria Helena — Barueri/SP, é a controladora responsável pelo tratamento dos dados pessoais coletados neste site.',
      },
      {
        heading: '2. Dados Coletados e Finalidade',
        body: 'Coletamos apenas os dados estritamente necessários para operar sua compra com segurança: nome completo, CPF/CNPJ (obrigatório para emissão fiscal e processamento de pagamentos), e-mail, telefone e endereço de entrega. Não armazenamos números completos de cartão de crédito nem códigos CVV em nossos servidores — toda tokenização ocorre diretamente no ambiente certificado PCI-DSS do Mercado Pago.',
      },
      {
        heading: '3. Compartilhamento com Parceiros Essenciais',
        body: 'Seus dados são compartilhados exclusivamente com operadores indispensáveis à conclusão do pedido: gateway de pagamentos (Mercado Pago), plataformas logísticas e transportadoras (Melhor Envio, Correios, Jadlog) e serviço de e-mail transacional. Nunca vendemos nem cedemos dados a terceiros para fins publicitários.',
      },
      {
        heading: '4. Seus Direitos (Titular de Dados)',
        body: 'Você pode, a qualquer momento, solicitar acesso, correção, portabilidade ou exclusão dos seus dados pessoais, bem como revogar o consentimento de newsletter, entrando em contato pelo e-mail guinacarautomotive@guinacar.com.br ou pela página de Contato.',
      },
    ],
  },
  termos: {
    eyebrow: 'Regras de Uso da Loja',
    title: 'Termos de Uso e Condições de Compra',
    breadcrumb: 'Termos de Uso',
    icon: FaFileContract,
    updatedAt: 'Dezembro de 2026',
    sections: [
      {
        heading: '1. Cadastro e Responsabilidade da Conta',
        body: 'Para finalizar pedidos, o cliente deve fornecer informações verdadeiras, completas e atualizadas (incluindo CPF válido e endereço correto). A guarda da senha de acesso é de responsabilidade exclusiva do usuário.',
      },
      {
        heading: '2. Compatibilidade das Peças e Aplicações',
        body: 'Cada anúncio traz especificações técnicas e aplicações de veículos (montadora, modelo, faixa de ano, motorização e versão). Recomendamos conferir sempre o código OEM ou confirmar com seu mecânico/nossa equipe técnica pelo WhatsApp antes da instalação.',
      },
      {
        heading: '3. Preços, Promoções, Estoque e Pagamento',
        body: 'Os preços e descontos exibidos são válidos enquanto durar o estoque ou o período da campanha promocional. A reserva do estoque ocorre no fechamento do pedido; pedidos via PIX vencem em 30 minutos e boletos em 3 dias úteis, sendo cancelados automaticamente caso o pagamento não seja confirmado dentro do prazo.',
      },
      {
        heading: '4. Entregas e Retirada na Loja Física',
        body: 'Os prazos de entrega passam a contar após a confirmação oficial do pagamento. Para pedidos na modalidade Retirada na Loja (Rua Iguape, 7 — Barueri/SP), é obrigatória a apresentação de documento oficial com foto e número do pedido.',
      },
    ],
  },
  sobre: {
    eyebrow: 'Nossa História & DNA Automotivo',
    title: 'Sobre a GuinaCar Autopeças',
    breadcrumb: 'Sobre a GuinaCar',
    icon: FaCar,
    updatedAt: 'Barueri / SP',
    sections: [
      {
        heading: 'Especialistas em Performance & Manutenção',
        body: 'A GuinaCar Autopeças (CNPJ 24.642.205/0001-39) nasceu com a missão de unir atendimento técnico de oficina com a agilidade do e-commerce moderno. Trabalhamos com peças originais e marcas líderes de mercado como Bosch, Cofap, Moura, Gates, Fram e linhas de alta performance.',
      },
      {
        heading: 'Loja Física em Barueri/SP e Envio para Todo o Brasil',
        body: 'Com estoque próprio na Rua Iguape, 7 — Jardim Maria Helena, Barueri/SP, oferecemos retirada rápida no balcão em até 2 horas úteis para a Grande São Paulo e despacho segurado via Correios e transportadoras parceiras (Melhor Envio) para todos os estados brasileiros.',
      },
      {
        heading: 'Compromisso com Transparência e Procedência',
        body: 'Cada peça cadastrada passa por conferência de aplicação veicular, procedência com garantia de fábrica e embalagem reforçada para chegar intacta à sua garagem ou oficina.',
      },
    ],
  },
}

export default function LegalPage({ type = 'privacidade' }) {
  const navigate = useNavigate()
  const doc = CONTENT[type] || CONTENT.privacidade
  const Icon = doc.icon

  return (
    <div className="page">
      <div className="container page-section legal-container">
        <button className="btn-voltar" onClick={() => navigate(-1)} aria-label="Voltar">
          <FaArrowLeft /> Voltar
        </button>

        <Breadcrumb items={[{ label: doc.breadcrumb }]} />

        <div className="legal-header panel">
          <div className="legal-header-icon">
            <Icon />
          </div>
          <div>
            <span className="eyebrow">{doc.eyebrow}</span>
            <h1 className="legal-title">{doc.title}</h1>
            <span className="legal-updated mono">
              GuinaCar Autopeças · CNPJ 24.642.205/0001-39 · Atualizado em {doc.updatedAt}
            </span>
          </div>
        </div>

        <div className="legal-body panel">
          {doc.sections.map((sec) => (
            <section key={sec.heading} className="legal-section">
              <h2>{sec.heading}</h2>
              <p>{sec.body}</p>
            </section>
          ))}

          <div className="legal-footer-cta">
            <p>Ficou com alguma dúvida ou precisa falar com nosso atendimento?</p>
            <Link to="/contato" className="btn btn-primary">
              Ir para Central de Ajuda
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
