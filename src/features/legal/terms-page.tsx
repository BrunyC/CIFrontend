import { Link } from 'react-router'
import { APP_NAME } from '@/components/brand/logo'
import { LegalLayout, LegalSection, LegalValue } from './legal-layout'

/** Termos de uso. Texto em rascunho: revisar com advogado antes de publicar. */
export function TermsPage() {
  return (
    <LegalLayout title="Termos de uso">
      <LegalSection title="1. Aceitação">
        <p>
          Estes termos regem o uso do {APP_NAME}, operado por <LegalValue field="companyName" />,
          CNPJ <LegalValue field="document" /> (“nós”). Ao criar uma conta ou usar a plataforma,
          você concorda com eles e com a <Link to="/privacidade">Política de privacidade</Link>. Se
          usar em nome de uma empresa, você declara ter poderes para aceitá-los por ela.
        </p>
      </LegalSection>

      <LegalSection title="2. O serviço">
        <p>
          O {APP_NAME} reúne num só painel o cadastro de produtos, o estoque, os pedidos, a emissão
          de notas fiscais e os anúncios em canais de venda conectados, como o Mercado Livre. Novas
          funções podem ser incluídas, alteradas ou descontinuadas com aviso prévio razoável.
        </p>
      </LegalSection>

      <LegalSection title="3. Conta e equipe">
        <ul>
          <li>Você precisa ter pelo menos 18 anos e informar dados verdadeiros e atualizados.</li>
          <li>
            Você é responsável pela senha e por tudo o que for feito na conta. Avise-nos se
            suspeitar de uso indevido.
          </li>
          <li>
            Quem convida pessoas para a equipe responde pelas permissões que dá e pelo que elas
            fazem na loja.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Canais de venda conectados">
        <p>
          Ao conectar um canal (como o Mercado Livre), você nos autoriza a acessar a conta dele em
          seu nome para publicar e atualizar anúncios, ajustar estoque e preço e trazer pedidos.
          Você continua sujeito às regras do canal, inclusive tarifas e políticas de anúncios. Não
          somos afiliados aos canais e não respondemos por indisponibilidade, mudanças ou decisões
          deles (por exemplo, anúncios pausados ou contas suspensas). Você pode desconectar o canal
          a qualquer momento.
        </p>
      </LegalSection>

      <LegalSection title="5. Notas fiscais">
        <p>
          A plataforma monta e transmite as notas com os dados que você cadastra (produtos, NCM,
          CFOP, regime tributário, clientes, certificado digital). A correção dessas informações e o
          cumprimento das obrigações fiscais da sua empresa são responsabilidade sua; recomendamos o
          acompanhamento de um contador. Rejeições ou atrasos da SEFAZ não dependem de nós.
        </p>
      </LegalSection>

      <LegalSection title="6. Uso permitido">
        <p>Não é permitido usar a plataforma para:</p>
        <ul>
          <li>vender produtos ilegais ou que violem direitos de terceiros;</li>
          <li>emitir documentos fiscais falsos ou com dados de terceiros sem autorização;</li>
          <li>tentar acessar dados de outras lojas, burlar limites ou atacar o sistema;</li>
          <li>enviar conteúdo ilícito, enganoso ou que viole as regras dos canais.</li>
        </ul>
        <p>Podemos suspender a conta que descumprir estas regras, avisando o motivo.</p>
      </LegalSection>

      <LegalSection title="7. Seus dados e seu conteúdo">
        <p>
          Produtos, fotos, descrições, pedidos e demais dados da loja continuam sendo seus. Você nos
          dá permissão para guardá-los, processá-los e enviá-los aos canais e órgãos que você
          escolher, apenas para prestar o serviço. Você garante ter direito de usar o que envia (por
          exemplo, as fotos). O tratamento de dados pessoais segue a{' '}
          <Link to="/privacidade">Política de privacidade</Link>; para os dados dos seus clientes,
          você é o controlador e nós, o operador.
        </p>
      </LegalSection>

      <LegalSection title="8. Fase atual e preço">
        <p>
          No momento, o {APP_NAME} está em construção e ainda não está recebendo clientes: o
          cadastro de novas lojas está fechado. Quando a plataforma for aberta, os planos e valores
          serão informados antes, e nada será cobrado sem a sua adesão.
        </p>
      </LegalSection>

      <LegalSection title="9. Disponibilidade">
        <p>
          Trabalhamos para manter a plataforma disponível e segura, mas podem ocorrer interrupções
          para manutenção ou por falhas de terceiros (canais, SEFAZ, provedores). Não garantimos
          funcionamento ininterrupto.
        </p>
      </LegalSection>

      <LegalSection title="10. Limitação de responsabilidade">
        <p>
          Na medida permitida pela lei, não respondemos por lucros cessantes, perda de vendas ou
          danos indiretos decorrentes do uso ou da indisponibilidade da plataforma, nem por atos dos
          canais conectados ou de órgãos públicos. Nada nestes termos afasta direitos que a lei não
          permita afastar.
        </p>
      </LegalSection>

      <LegalSection title="11. Encerramento">
        <p>
          O proprietário pode encerrar a conta quando quiser, em Dados da empresa. Antes, baixe o
          que precisar (os dados da conta na mesma tela e os XML das notas fiscais em Nota fiscal).
          O acesso de toda a equipe é cortado na hora e os canais são desconectados; nos 30 dias
          seguintes a conta ainda pode ser reaberta pelo e-mail <LegalValue field="supportEmail" />.
          Depois disso, os dados são apagados ou anonimizados, exceto os que a lei manda guardar
          (notas fiscais, pedidos concluídos e o cadastro mínimo da empresa), que são apagados
          quando o prazo fiscal de 5 anos termina, como descrito na Política de privacidade. O
          proprietário recebe por e-mail o resumo do que será apagado. Os anúncios continuam no
          canal de venda.
        </p>
      </LegalSection>

      <LegalSection title="12. Mudanças nestes termos">
        <p>
          Podemos atualizar estes termos. Mudanças importantes serão avisadas no painel ou por
          e-mail com antecedência; continuar usando depois disso significa aceitar a nova versão.
        </p>
      </LegalSection>

      <LegalSection title="13. Lei e foro">
        <p>
          Estes termos seguem a lei brasileira. Fica eleito o foro de <LegalValue field="forum" />,
          ressalvado o direito do consumidor de propor ação no seu domicílio.
        </p>
        <p>
          Contato: <LegalValue field="supportEmail" />.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
