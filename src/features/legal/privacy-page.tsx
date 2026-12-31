import { Link } from 'react-router'
import { APP_NAME } from '@/components/brand/logo'
import { LegalLayout, LegalSection, LegalValue } from './legal-layout'

/**
 * Política de privacidade (LGPD, Lei 13.709/2018). Texto em rascunho: revisar
 * com advogado antes de publicar e manter alinhado ao que o sistema faz de fato.
 */
export function PrivacyPage() {
  return (
    <LegalLayout title="Política de privacidade">
      <LegalSection title="1. Quem somos">
        <p>
          O {APP_NAME} é uma plataforma para lojistas gerenciarem produtos, estoque, pedidos, notas
          fiscais e anúncios em canais de venda como o Mercado Livre. Ele é operado por{' '}
          <LegalValue field="companyName" />, CNPJ <LegalValue field="document" />, com sede em{' '}
          <LegalValue field="address" /> (“nós”).
        </p>
        <p>
          Esta política explica quais dados pessoais tratamos, por que, com quem compartilhamos, por
          quanto tempo guardamos e como você exerce seus direitos.
        </p>
      </LegalSection>

      <LegalSection title="2. Nosso papel com cada tipo de dado">
        <ul>
          <li>
            <strong>Dados de quem usa a plataforma</strong> (o lojista e a equipe dele): somos o{' '}
            <em>controlador</em>, ou seja, decidimos como esses dados são tratados.
          </li>
          <li>
            <strong>Dados dos clientes do lojista</strong> (compradores que aparecem nos pedidos e
            nas notas fiscais): o lojista é o controlador e nós somos o <em>operador</em>. Tratamos
            esses dados só para prestar o serviço ao lojista, conforme as instruções dele.
            Compradores que quiserem exercer seus direitos devem procurar a loja onde compraram; nós
            ajudamos a loja a atender o pedido.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Dados que tratamos">
        <ul>
          <li>
            <strong>Conta:</strong> nome, e-mail e senha. A senha é guardada apenas de forma
            irreversível (hash), nunca em texto.
          </li>
          <li>
            <strong>Empresa:</strong> nome da loja, razão social, CPF ou CNPJ, inscrição estadual,
            regime tributário, telefone, e-mail e endereço.
          </li>
          <li>
            <strong>Certificado digital (A1) e senha dele</strong>, quando enviados para emitir
            notas fiscais. Ficam criptografados.
          </li>
          <li>
            <strong>Conexão com o Mercado Livre:</strong> identificação e apelido da conta conectada
            e as chaves de acesso fornecidas pelo Mercado Livre, que ficam criptografadas. Nunca
            recebemos sua senha do Mercado Livre.
          </li>
          <li>
            <strong>Operação da loja:</strong> produtos, fotos, estoque, pedidos, anúncios, valores
            financeiros e notas fiscais (incluindo os arquivos XML).
          </li>
          <li>
            <strong>Clientes do lojista:</strong> nome, CPF ou CNPJ, telefone, e-mail e endereço de
            entrega e de faturamento, vindos do canal de venda ou digitados pelo lojista.
          </li>
          <li>
            <strong>Contato pela página inicial</strong> ("Quero conhecer"): nome, e-mail e, se você
            informar, WhatsApp, nome da loja e a mensagem.
          </li>
          <li>
            <strong>Dados técnicos:</strong> endereço IP e identificação do navegador nas sessões de
            login, e registros de acesso e de erros, usados para segurança e para resolver
            problemas.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Para que usamos e com qual base legal">
        <ul>
          <li>
            <strong>Prestar o serviço contratado</strong> (criar e manter a conta, cadastrar
            produtos, sincronizar pedidos e estoque, publicar anúncios, emitir notas): execução de
            contrato (art. 7º, V, da LGPD).
          </li>
          <li>
            <strong>Emitir e guardar documentos fiscais</strong> pelo prazo exigido pela legislação:
            cumprimento de obrigação legal ou regulatória (art. 7º, II).
          </li>
          <li>
            <strong>Segurança</strong> (limite de tentativas de login, detecção de uso indevido da
            sessão, registros de acesso): legítimo interesse (art. 7º, IX) e cumprimento do Marco
            Civil da Internet.
          </li>
          <li>
            <strong>Avisos sobre a conta</strong> (confirmação de e-mail, redefinição de senha,
            alertas de segurança): execução de contrato.
          </li>
          <li>
            <strong>Responder quem pediu contato</strong> pela página inicial e apresentar a
            plataforma: procedimentos preliminares a pedido do titular (art. 7º, V).
          </li>
          <li>
            <strong>Defesa em processos</strong> e atendimento a autoridades: exercício regular de
            direitos (art. 7º, VI).
          </li>
        </ul>
        <p>Não vendemos dados pessoais e não os usamos para publicidade.</p>
      </LegalSection>

      <LegalSection title="5. Com quem compartilhamos">
        <ul>
          <li>
            <strong>Mercado Livre</strong> e outros canais que você conectar, para publicar anúncios
            e trazer pedidos. Cada canal tem a própria política de privacidade.
          </li>
          <li>
            <strong>Secretaria da Fazenda (SEFAZ)</strong> e a empresa parceira de emissão de nota
            fiscal, quando você emite uma NF-e.
          </li>
          <li>
            <strong>Prestadores de infraestrutura</strong> (hospedagem, armazenamento de arquivos e
            envio de e-mails), que tratam os dados só para nos prestar o serviço:{' '}
            <LegalValue field="hosting" />.
          </li>
          <li>
            <strong>Autoridades</strong>, quando exigido por lei ou ordem judicial.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Transferência para fora do Brasil">
        <p>
          Se algum prestador guardar dados fora do Brasil, isso só acontecerá com as garantias
          previstas no art. 33 da LGPD (por exemplo, cláusulas contratuais aprovadas pela ANPD).
          Onde os dados ficam: <LegalValue field="hosting" />.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies e armazenamento no navegador">
        <p>
          Usamos um único cookie, essencial para manter você conectado com segurança (ele não pode
          ser lido por scripts da página). Também guardamos no navegador preferências de tela, como
          o tema e o menu recolhido. Não usamos cookies de publicidade nem de rastreamento de
          terceiros.
        </p>
      </LegalSection>

      <LegalSection title="8. Por quanto tempo guardamos">
        <ul>
          <li>Dados da conta e da operação: enquanto a conta estiver ativa.</li>
          <li>Sessões de login: até 30 dias sem uso ou até você sair.</li>
          <li>
            Notas fiscais e arquivos XML: pelo menos 5 anos, como exige a legislação fiscal, mesmo
            após o encerramento da conta. O prazo conta a partir de 1º de janeiro do ano seguinte ao
            da nota; depois dele, as notas de contas encerradas são apagadas.
          </li>
          <li>
            Registros de acesso (data, hora e endereço IP ao entrar, durante o uso e ao sair): 6
            meses, como exige o Marco Civil da Internet, mesmo após o encerramento da conta. Depois
            disso são apagados.
          </li>
          <li>
            Pedidos com nota fiscal: nome, CPF ou CNPJ, endereço, rastreio, comprovante de entrega e
            identificação do pagamento do comprador ficam pelo prazo fiscal, mesmo após o
            encerramento da conta ou um pedido de exclusão do comprador. Contato (e-mail e telefone)
            é apagado.
          </li>
          <li>
            Compras concluídas sem nota: nome, CPF ou CNPJ, endereço de entrega e comprovante de
            envio ficam, com acesso restrito, para resolver trocas, devoluções e disputas. Contato é
            apagado. Pedidos não concluídos são apagados por completo.
          </li>
          <li>
            Dados guardados só por exigência legal (de contas encerradas ou de compradores que
            pediram a exclusão): apagados quando o prazo de 5 anos termina. Da conta encerrada fica
            também o cadastro mínimo da empresa (razão social, CNPJ e inscrição estadual), que
            identifica quem emitiu as notas guardadas; ele é apagado depois da última nota.
          </li>
          <li>Fotos enviadas e não usadas em nenhum produto: apagadas em até 24 horas.</li>
          <li>Contatos da página inicial ("Quero conhecer"): 12 meses, depois são apagados.</li>
        </ul>
        <p>
          Quando a conta é encerrada, o acesso é cortado na hora, o proprietário recebe por e-mail o
          resumo do que será apagado e, depois de 30 dias, apagamos ou anonimizamos os dados, exceto
          os que a lei manda guardar. Quando o prazo legal termina, esses também são apagados.
        </p>
      </LegalSection>

      <LegalSection title="9. Como protegemos os dados">
        <ul>
          <li>Conexão criptografada (HTTPS) em todo o acesso.</li>
          <li>Senhas com hash; certificado digital e chaves de integração criptografados.</li>
          <li>Cada loja só acessa os próprios dados; a equipe tem permissões por função.</li>
          <li>Sessões curtas, renovação segura e encerramento de sessões suspeitas.</li>
        </ul>
        <p>
          Se acontecer um incidente de segurança com risco relevante, avisaremos os afetados e a
          ANPD, como manda a LGPD.
        </p>
      </LegalSection>

      <LegalSection title="10. Seus direitos">
        <p>Pela LGPD (art. 18), você pode pedir:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos ou errados;</li>
          <li>anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;</li>
          <li>portabilidade dos dados;</li>
          <li>informação sobre com quem compartilhamos;</li>
          <li>eliminação dos dados e encerramento da conta, salvo os que a lei manda guardar.</li>
        </ul>
        <p>
          Boa parte disso você faz direto no painel: corrigir dados (Minha conta, Dados da empresa),
          baixar todos os dados da conta e encerrá-la (Dados da empresa) e exportar os XML das notas
          fiscais. Para o resto, escreva para <LegalValue field="privacyEmail" />. Respondemos em
          até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </LegalSection>

      <LegalSection title="11. Encarregado (DPO)">
        <p>
          Encarregado pelo tratamento de dados: <LegalValue field="dpoName" />, pelo e-mail{' '}
          <LegalValue field="privacyEmail" />.
        </p>
      </LegalSection>

      <LegalSection title="12. Idade mínima">
        <p>A plataforma é destinada a empresas e pessoas maiores de 18 anos.</p>
      </LegalSection>

      <LegalSection title="13. Mudanças nesta política">
        <p>
          Podemos atualizar esta política. Mudanças importantes serão avisadas no painel ou por
          e-mail antes de valer. Veja também os <Link to="/termos">Termos de uso</Link>.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
