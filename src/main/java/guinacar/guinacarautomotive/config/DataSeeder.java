package guinacar.guinacarautomotive.config;

import guinacar.guinacarautomotive.model.Categoria;
import guinacar.guinacarautomotive.model.ModeloVeiculo;
import guinacar.guinacarautomotive.model.Montadora;
import guinacar.guinacarautomotive.model.OficinaServicoCatalogo;
import guinacar.guinacarautomotive.model.OpcaoVeiculo;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.ProdutoSpec;
import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.CategoriaRepository;
import guinacar.guinacarautomotive.repository.ModeloVeiculoRepository;
import guinacar.guinacarautomotive.repository.MontadoraRepository;
import guinacar.guinacarautomotive.repository.OficinaServicoCatalogoRepository;
import guinacar.guinacarautomotive.repository.OpcaoVeiculoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.service.CpfValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Statement;
import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final CategoriaRepository categoriaRepository;
    private final MontadoraRepository montadoraRepository;
    private final ModeloVeiculoRepository modeloVeiculoRepository;
    private final OpcaoVeiculoRepository opcaoVeiculoRepository;
    private final OficinaServicoCatalogoRepository oficinaServicoRepository;
    private final UsuarioRepository usuarioRepository;
    private final ProdutoRepository produtoRepository;
    private final PasswordEncoder passwordEncoder;
    private final CpfValidator cpfValidator;
    private final DataSource dataSource;
    private final String adminInitialEmail;
    private final String adminInitialPassword;

    public DataSeeder(CategoriaRepository categoriaRepository,
                      MontadoraRepository montadoraRepository,
                      ModeloVeiculoRepository modeloVeiculoRepository,
                      OpcaoVeiculoRepository opcaoVeiculoRepository,
                      OficinaServicoCatalogoRepository oficinaServicoRepository,
                      UsuarioRepository usuarioRepository,
                      ProdutoRepository produtoRepository,
                      PasswordEncoder passwordEncoder,
                      CpfValidator cpfValidator,
                      DataSource dataSource,
                      @Value("${app.admin.initial-email:admin@guinacar.com.br}") String adminInitialEmail,
                      @Value("${app.admin.initial-password:Admin@123}") String adminInitialPassword) {
        this.categoriaRepository = categoriaRepository;
        this.montadoraRepository = montadoraRepository;
        this.modeloVeiculoRepository = modeloVeiculoRepository;
        this.opcaoVeiculoRepository = opcaoVeiculoRepository;
        this.oficinaServicoRepository = oficinaServicoRepository;
        this.usuarioRepository = usuarioRepository;
        this.produtoRepository = produtoRepository;
        this.passwordEncoder = passwordEncoder;
        this.cpfValidator = cpfValidator;
        this.dataSource = dataSource;
        this.adminInitialEmail = adminInitialEmail;
        this.adminInitialPassword = adminInitialPassword;
    }

    @Override
    public void run(String... args) {
        sincronizarConstraintsEnum();
        higienizarCadastrosTecnicosClientes();
        if (categoriaRepository.count() == 0) {
            seedCategorias();
            log.info("Seed de categorias executado com sucesso.");
        }
        sincronizarMontadorasEModelos();
        sincronizarOpcoesAplicacao();
        seedAdminPadrao();
        seedConsumidorFinalPdv();
        seedProdutosIniciais();
        seedServicosOficina();
    }

    /**
     * Hibernate 6 cria CHECK constraints para enums (@Enumerated(STRING)) ao criar
     * a tabela, mas ddl-auto=update não atualiza essas constraints quando novos
     * valores são adicionados (ex.: FUNCIONARIO em Role ou AGUARDANDO_PAGAMENTO em StatusPedido).
     */
    private void sincronizarConstraintsEnum() {
        try (Connection conn = dataSource.getConnection();
             Statement stmt = conn.createStatement()) {
            // Garante primeiro as colunas críticas de usuarios (login/oficina/clientes PF e PJ sem e-mail/CPF fictício)
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ALTER COLUMN email DROP NOT NULL");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ALTER COLUMN cpf DROP NOT NULL");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ALTER COLUMN telefone DROP NOT NULL");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS tipo_pessoa varchar(4) DEFAULT 'PF'");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS cnpj varchar(14)");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS razao_social varchar(180)");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS inscricao_estadual varchar(30)");
            executarSqlSeguro(stmt, "UPDATE usuarios SET tipo_pessoa = 'PF' WHERE tipo_pessoa IS NULL OR tipo_pessoa = ''");
            executarSqlSeguro(stmt, "CREATE UNIQUE INDEX IF NOT EXISTS uk_usuarios_cnpj ON usuarios (cnpj) WHERE cnpj IS NOT NULL");

            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS mecanico boolean NOT NULL DEFAULT false");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios ADD COLUMN IF NOT EXISTS comissao_mecanico_pct numeric(5,2) DEFAULT 0");
            executarSqlSeguro(stmt, "UPDATE usuarios SET mecanico = false WHERE mecanico IS NULL");
            executarSqlSeguro(stmt, "UPDATE usuarios SET comissao_mecanico_pct = 0 WHERE comissao_mecanico_pct IS NULL");

            // Colunas do Checklist Semáforo, Box/Elevador, Pós-Venda (Revisão) e Link Público na Oficina
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS token_publico varchar(64)");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS box_elevador varchar(40)");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS checklist_json text");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS proxima_revisao_data date");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS proxima_revisao_km integer");
            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_ordens_servico ADD COLUMN IF NOT EXISTS aprovado_online_por varchar(120)");

            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS oficina_agendamentos DROP CONSTRAINT IF EXISTS oficina_agendamentos_status_check");
            executarSqlSeguro(stmt,
                    "ALTER TABLE IF EXISTS oficina_agendamentos ADD CONSTRAINT oficina_agendamentos_status_check " +
                            "CHECK (status IN ('PENDENTE', 'CONFIRMADO', 'EM_ATENDIMENTO', 'CONCLUIDO', 'CANCELADO'))");

            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS chat_conversas DROP CONSTRAINT IF EXISTS chat_conversas_contexto_tipo_check");
            executarSqlSeguro(stmt,
                    "ALTER TABLE IF EXISTS chat_conversas ADD CONSTRAINT chat_conversas_contexto_tipo_check " +
                            "CHECK (contexto_tipo IN ('PEDIDO', 'ORDEM_SERVICO', 'ATENDIMENTO_LOJA', 'ATENDIMENTO_OFICINA'))");

            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS chat_auto_atendimento_config DROP CONSTRAINT IF EXISTS chat_auto_atendimento_config_contexto_tipo_check");
            executarSqlSeguro(stmt,
                    "ALTER TABLE IF EXISTS chat_auto_atendimento_config ADD CONSTRAINT chat_auto_atendimento_config_contexto_tipo_check " +
                            "CHECK (contexto_tipo IN ('PEDIDO', 'ORDEM_SERVICO', 'ATENDIMENTO_LOJA', 'ATENDIMENTO_OFICINA'))");

            executarSqlSeguro(stmt, "ALTER TABLE IF EXISTS usuarios DROP CONSTRAINT IF EXISTS usuarios_role_check");
            executarSqlSeguro(stmt,
                    "ALTER TABLE IF EXISTS usuarios ADD CONSTRAINT usuarios_role_check " +
                            "CHECK (role IN ('USER', 'FUNCIONARIO', 'ADMIN'))");

            stmt.execute("ALTER TABLE IF EXISTS pedidos DROP CONSTRAINT IF EXISTS pedidos_status_check");
            stmt.execute(
                    "ALTER TABLE IF EXISTS pedidos ADD CONSTRAINT pedidos_status_check " +
                            "CHECK (status IN ('AGUARDANDO_PAGAMENTO', 'CONFIRMADO', 'EM_SEPARACAO', 'ENVIADO', 'ENTREGUE', 'DEVOLUCAO_SOLICITADA', 'DEVOLVIDO', 'CANCELADO'))");

            stmt.execute("ALTER TABLE IF EXISTS pedidos DROP CONSTRAINT IF EXISTS pedidos_forma_pagamento_check");
            stmt.execute(
                    "ALTER TABLE IF EXISTS pedidos ADD CONSTRAINT pedidos_forma_pagamento_check " +
                            "CHECK (forma_pagamento IS NULL OR forma_pagamento IN ('PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'DINHEIRO', 'MISTO', 'BOLETO'))");

            stmt.execute("ALTER TABLE IF EXISTS pedidos DROP CONSTRAINT IF EXISTS pedidos_canal_venda_check");
            stmt.execute(
                    "ALTER TABLE IF EXISTS pedidos ADD CONSTRAINT pedidos_canal_venda_check " +
                            "CHECK (canal_venda IS NULL OR canal_venda IN ('ONLINE', 'BALCAO', 'APP'))");

            stmt.execute("UPDATE pedidos SET canal_venda = 'ONLINE' WHERE canal_venda IS NULL");

            // Garante colunas adicionadas em tabelas já populadas (PostgreSQL rejeita ADD COLUMN NOT NULL sem DEFAULT via ddl-auto=update)
            stmt.execute("ALTER TABLE IF EXISTS promocoes ADD COLUMN IF NOT EXISTS exclusiva_clube boolean NOT NULL DEFAULT false");
            stmt.execute("ALTER TABLE IF EXISTS promocoes ADD COLUMN IF NOT EXISTS mensagem_email varchar(1000)");
            stmt.execute("ALTER TABLE IF EXISTS promocoes ADD COLUMN IF NOT EXISTS email_enviado_em timestamp");
            stmt.execute("ALTER TABLE IF EXISTS promocoes ADD COLUMN IF NOT EXISTS total_emails_enviados integer DEFAULT 0");
            stmt.execute("UPDATE promocoes SET exclusiva_clube = false WHERE exclusiva_clube IS NULL");
            stmt.execute("UPDATE promocoes SET total_emails_enviados = 0 WHERE total_emails_enviados IS NULL");

            stmt.execute("ALTER TABLE IF EXISTS cupons ADD COLUMN IF NOT EXISTS exclusivo_clube boolean NOT NULL DEFAULT false");
            stmt.execute("UPDATE cupons SET exclusivo_clube = false WHERE exclusivo_clube IS NULL");

            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS cest varchar(10)");
            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS cfop varchar(6) DEFAULT '5102'");
            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS csosn varchar(6) DEFAULT '102'");
            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS origem varchar(2) DEFAULT '0'");
            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS unidade_comercial varchar(10) DEFAULT 'UN'");
            stmt.execute("ALTER TABLE IF EXISTS produtos ADD COLUMN IF NOT EXISTS localizacao_estoque varchar(80)");

            stmt.execute("ALTER TABLE IF EXISTS itens_pedido ADD COLUMN IF NOT EXISTS desconto_item numeric(12,2) DEFAULT 0");
            stmt.execute("UPDATE itens_pedido SET desconto_item = 0 WHERE desconto_item IS NULL");

            // Multi-PDV (PDV-01, PDV-02) + Troca de Turno: colunas seguras e migração de índice único por (data, terminal)
            stmt.execute("ALTER TABLE IF EXISTS caixas_sessoes ADD COLUMN IF NOT EXISTS terminal_codigo varchar(20) NOT NULL DEFAULT 'PDV-01'");
            stmt.execute("UPDATE caixas_sessoes SET terminal_codigo = 'PDV-01' WHERE terminal_codigo IS NULL OR terminal_codigo = ''");
            stmt.execute("ALTER TABLE IF EXISTS caixas_sessoes ADD COLUMN IF NOT EXISTS motivo_fechamento varchar(30)");

            stmt.execute("ALTER TABLE IF EXISTS pdv_audit_logs ADD COLUMN IF NOT EXISTS terminal_codigo varchar(20) DEFAULT 'PDV-01'");
            stmt.execute("UPDATE pdv_audit_logs SET terminal_codigo = 'PDV-01' WHERE terminal_codigo IS NULL OR terminal_codigo = ''");

            stmt.execute("ALTER TABLE IF EXISTS pdv_dias_operacionais ADD COLUMN IF NOT EXISTS terminal_codigo varchar(20) NOT NULL DEFAULT 'PDV-01'");
            stmt.execute("UPDATE pdv_dias_operacionais SET terminal_codigo = 'PDV-01' WHERE terminal_codigo IS NULL OR terminal_codigo = ''");
            executarSqlSeguro(stmt, """
                    DO $$
                    DECLARE
                        r record;
                    BEGIN
                        IF to_regclass('public.pdv_dias_operacionais') IS NOT NULL THEN
                            FOR r IN
                                SELECT c.conname
                                FROM pg_constraint c
                                WHERE c.conrelid = 'pdv_dias_operacionais'::regclass
                                  AND c.contype = 'u'
                                  AND array_length(c.conkey, 1) = 1
                                  AND EXISTS (
                                      SELECT 1 FROM pg_attribute a
                                      WHERE a.attrelid = c.conrelid
                                        AND a.attnum = c.conkey[1]
                                        AND a.attname = 'data_operacional'
                                  )
                            LOOP
                                EXECUTE format('ALTER TABLE pdv_dias_operacionais DROP CONSTRAINT IF EXISTS %I', r.conname);
                            END LOOP;
                        END IF;
                    END $$;
                    """);
            executarSqlSeguro(stmt, "DROP INDEX IF EXISTS idx_pdv_dia_data");
            executarSqlSeguro(stmt, "CREATE UNIQUE INDEX IF NOT EXISTS idx_pdv_dia_data_terminal ON pdv_dias_operacionais (data_operacional, terminal_codigo)");

            log.info("Constraints de enum e colunas incrementais de schema sincronizadas com sucesso.");
        } catch (Exception e) {
            log.warn("Não foi possível atualizar constraints de enum automaticamente: {}", e.getMessage());
        }
    }

    private void executarSqlSeguro(Statement stmt, String sql) {
        try {
            stmt.execute(sql);
        } catch (Exception e) {
            log.warn("Aviso ao executar migração incremental [{}]: {}", sql.substring(0, Math.min(80, sql.length())), e.getMessage());
        }
    }

    /**
     * Remove e-mails fictícios gerados anteriormente na abertura rápida de OS/PDV
     * (@oficina.guinacar.com.br / @balcao.guinacar.com.br) e CPFs técnicos aleatórios
     * inválidos (90...), preservando integralmente CPFs/e-mails reais e o perfil Consumidor Final.
     */
    private void higienizarCadastrosTecnicosClientes() {
        try {
            List<Usuario> usuarios = usuarioRepository.findAll();
            int higienizados = 0;
            for (Usuario u : usuarios) {
                if (u.getRole() != Role.USER) continue;
                String email = u.getEmail() != null ? u.getEmail().trim().toLowerCase() : null;
                if ("consumidor.final@guinacar.com.br".equals(email)) continue;

                boolean alterou = false;
                boolean eraEmailTecnico = email != null && (
                        email.endsWith("@oficina.guinacar.com.br")
                                || email.endsWith("@balcao.guinacar.com.br"));

                if (eraEmailTecnico) {
                    u.setEmail(null);
                    alterou = true;
                }

                // Limpa CPFs técnicos aleatórios (sem dígitos verificadores válidos) gerados no fluxo antigo
                if (u.getCpf() != null && !u.getCpf().isBlank() && !cpfValidator.isValido(u.getCpf())) {
                    if (eraEmailTecnico || u.getCpf().startsWith("9")) {
                        u.setCpf(null);
                        alterou = true;
                    }
                }

                if ("11999999999".equals(u.getTelefone()) && eraEmailTecnico) {
                    u.setTelefone(null);
                    alterou = true;
                }

                if (u.getTipoPessoa() == null || u.getTipoPessoa().isBlank()) {
                    u.setTipoPessoa(u.getCnpj() != null && !u.getCnpj().isBlank() ? "PJ" : "PF");
                    alterou = true;
                }

                if (alterou) {
                    usuarioRepository.save(u);
                    higienizados++;
                }
            }
            if (higienizados > 0) {
                log.info("Higienizados {} cadastro(s) de clientes que possuíam e-mail/CPF técnico provisório.", higienizados);
            }
        } catch (Exception e) {
            log.warn("Aviso ao higienizar cadastros técnicos de clientes: {}", e.getMessage());
        }
    }

    private void seedAdminPadrao() {
        if (usuarioRepository.existsByRole(Role.ADMIN)) {
            return;
        }
        String emailAdmin = adminInitialEmail;
        if (usuarioRepository.existsByEmail(emailAdmin)) {
            return;
        }
        Usuario admin = new Usuario();
        admin.setNome("Administrador GuinaCar");
        admin.setEmail(emailAdmin);
        admin.setSenha(passwordEncoder.encode(adminInitialPassword));
        admin.setCpf("52998224725");
        admin.setTelefone("11999990000");
        admin.setRole(Role.ADMIN);
        admin.setCargo("Proprietário");
        admin.setDepartamento("Diretoria");
        admin.setAtivo(true);
        usuarioRepository.save(admin);
        log.info("Conta ADMIN inicial criada -> email: {} (senha definida por ambiente)", emailAdmin);
    }

    private void seedConsumidorFinalPdv() {
        String email = "consumidor.final@guinacar.com.br";
        if (usuarioRepository.existsByEmail(email)) {
            return;
        }
        Usuario consumidor = new Usuario();
        consumidor.setNome("Consumidor Final (Balcão)");
        consumidor.setEmail(email);
        consumidor.setSenha(passwordEncoder.encode("Pdv@ConsumidorFinal#2026!Locked"));
        consumidor.setCpf("00000000000");
        consumidor.setTelefone("11998158461");
        consumidor.setRole(Role.USER);
        consumidor.setAtivo(false);
        usuarioRepository.save(consumidor);
        log.info("Perfil técnico Consumidor Final (Balcão) criado para vendas avulsas no PDV.");
    }

    private void seedProdutosIniciais() {
        if (produtoRepository.count() > 0) {
            return;
        }
        criarProdutoSeed("pastilha-freio-bosch", "Pastilha de Freio Bosch", "Bosch",
                "Pastilhas de freio dianteiras Bosch com composto cerâmico de baixo ruído e alta durabilidade.",
                new BigDecimal("189.90"), 34, "freios",
                "https://placehold.co/600x460/17171a/e0122a?font=oswald&text=Pastilha+Bosch",
                List.of(new ProdutoSpec("Posição", "Dianteira"), new ProdutoSpec("Material", "Cerâmico")));

        criarProdutoSeed("filtro-oleo-fram", "Filtro de Óleo Fram", "Fram",
                "Filtro de óleo Fram com elemento filtrante de alta retenção para proteção do motor.",
                new BigDecimal("39.90"), 62, "lubrificantes",
                "https://placehold.co/600x460/17171a/f4f4f3?font=oswald&text=Filtro+Fram",
                List.of(new ProdutoSpec("Tipo", "Rosca"), new ProdutoSpec("Vida útil", "Até 10.000 km")));

        criarProdutoSeed("amortecedor-cofap", "Amortecedor Cofap", "Cofap",
                "Amortecedor dianteiro Cofap a gás pressurizado para estabilidade e conforto.",
                new BigDecimal("279.00"), 18, "suspensao",
                "https://placehold.co/600x460/17171a/e0122a?font=oswald&text=Amortecedor+Cofap",
                List.of(new ProdutoSpec("Tecnologia", "Gás pressurizado"), new ProdutoSpec("Garantia", "12 meses")));

        criarProdutoSeed("farol-honda-civic", "Farol Honda Civic", "Original",
                "Farol principal de alta luminosidade com encaixe original de fábrica.",
                new BigDecimal("549.00"), 4, "iluminacao",
                "https://placehold.co/600x460/17171a/f4f4f3?font=oswald&text=Farol+Civic",
                List.of(new ProdutoSpec("Lado", "Direito"), new ProdutoSpec("Lente", "Policarbonato")));

        criarProdutoSeed("bateria-moura-60ah", "Bateria Moura 60Ah", "Moura",
                "Bateria automotiva selada Moura 60Ah com alta corrente de partida a frio.",
                new BigDecimal("489.90"), 11, "eletrica",
                "https://placehold.co/600x460/17171a/e0122a?font=oswald&text=Bateria+Moura+60Ah",
                List.of(new ProdutoSpec("Capacidade", "60Ah"), new ProdutoSpec("Garantia", "24 meses")));

        criarProdutoSeed("kit-correia-dentada-gates", "Kit Correia Dentada Gates", "Gates",
                "Kit completo com correia sincronizadora e tensor para manutenção preventiva do motor.",
                new BigDecimal("239.50"), 3, "motor",
                "https://placehold.co/600x460/17171a/f4f4f3?font=oswald&text=Kit+Gates",
                List.of(new ProdutoSpec("Aplicação", "Motores 1.0 / 1.4 / 1.6"), new ProdutoSpec("Troca", "60.000 km")));

        log.info("Seed de produtos iniciais executado com sucesso.");
    }

    private void seedServicosOficina() {
        List<OficinaServicoCatalogo> padrao = List.of(
                new OficinaServicoCatalogo("Troca de Óleo e Filtro do Motor", "REVISAO", "Substituição de óleo lubrificante, filtro de óleo e inspeção de vazamentos.", new BigDecimal("80.00"), 40, 90),
                new OficinaServicoCatalogo("Revisão Preventiva Completa", "REVISAO", "Check-up completo de 30 itens: freios, suspensão, fluidos, filtros, correias e scanner.", new BigDecimal("220.00"), 120, 90),
                new OficinaServicoCatalogo("Troca de Pastilhas de Freio (Par)", "FREIOS", "Substituição de pastilhas dianteiras ou traseiras, limpeza de pinças e teste de frenagem.", new BigDecimal("120.00"), 60, 90),
                new OficinaServicoCatalogo("Troca de Discos e Pastilhas de Freio", "FREIOS", "Substituição do conjunto de discos e pastilhas com limpeza e lubrificação de guias.", new BigDecimal("190.00"), 90, 90),
                new OficinaServicoCatalogo("Sangria e Troca de Fluido de Freio", "FREIOS", "Substituição completa do fluido DOT4 e sangria nas 4 rodas.", new BigDecimal("110.00"), 45, 90),
                new OficinaServicoCatalogo("Troca de Amortecedores (Par)", "SUSPENSAO", "Substituição de amortecedores, batentes, coifas e coxins.", new BigDecimal("240.00"), 120, 90),
                new OficinaServicoCatalogo("Revisão de Suspensão (Pivôs, Terminais e Buchas)", "SUSPENSAO", "Mão de obra para troca de componentes de suspensão com inspeção geral.", new BigDecimal("260.00"), 150, 90),
                new OficinaServicoCatalogo("Alinhamento 3D + Balanceamento (4 Rodas)", "ALINHAMENTO", "Alinhamento computadorizado da direção e balanceamento das 4 rodas.", new BigDecimal("140.00"), 60, 30),
                new OficinaServicoCatalogo("Troca de Kit Correia Dentada + Tensor", "MOTOR", "Substituição da correia sincronizadora, tensor e conferência de ponto do motor.", new BigDecimal("350.00"), 180, 90),
                new OficinaServicoCatalogo("Limpeza de Bicos Injetores e Corpo TBI", "MOTOR", "Limpeza ultrassônica dos bicos injetores, descarbonização TBI e calibração.", new BigDecimal("180.00"), 90, 90),
                new OficinaServicoCatalogo("Troca de Velas e Cabos de Ignição", "ELETRICA", "Substituição de velas, cabos/bobinas e teste de centelha.", new BigDecimal("95.00"), 45, 90),
                new OficinaServicoCatalogo("Diagnóstico Eletrônico via Scanner OBD2", "DIAGNOSTICO", "Leitura de códigos de falha, parâmetros em tempo real e reset de luz de injeção.", new BigDecimal("100.00"), 40, 30),
                new OficinaServicoCatalogo("Troca de Kit de Embreagem", "TRANSMISSAO", "Remoção de câmbio, troca de platô, disco, rolamento/atuador e teste de rodagem.", new BigDecimal("520.00"), 300, 90),
                new OficinaServicoCatalogo("Higienização e Troca de Filtro de Cabine", "AR_CONDICIONADO", "Oxi-sanitização do sistema de ar-condicionado e troca do filtro antipólen.", new BigDecimal("90.00"), 40, 30),
                new OficinaServicoCatalogo("Recarga de Gás do Ar-Condicionado", "AR_CONDICIONADO", "Vácuo, teste de estanqueidade e recarga de gás refrigerante R134a.", new BigDecimal("210.00"), 75, 90)
        );
        int inseridos = 0;
        for (OficinaServicoCatalogo s : padrao) {
            if (!oficinaServicoRepository.existsByNomeIgnoreCase(s.getNome())) {
                oficinaServicoRepository.save(s);
                inseridos++;
            }
        }
        if (inseridos > 0) {
            log.info("Catálogo inicial de serviços da Oficina Mecânica populado: +{} serviço(s).", inseridos);
        }
    }

    private void criarProdutoSeed(String slug, String nome, String fabricante, String descricao,
                                  BigDecimal preco, int estoque, String categoriaSlug, String imagem,
                                  List<ProdutoSpec> specs) {
        categoriaRepository.findBySlug(categoriaSlug).ifPresent(cat -> {
            if (!produtoRepository.existsBySlug(slug)) {
                Produto p = new Produto();
                p.setSlug(slug);
                p.setName(nome);
                p.setManufacturer(fabricante);
                p.setDescription(descricao);
                p.setPrice(preco);
                p.setStock(estoque);
                p.setActive(true);
                p.setImage(imagem);
                p.setCategory(cat);
                p.setSpecs(specs);
                produtoRepository.save(p);
            }
        });
    }

    private void seedCategorias() {
        List<Categoria> categorias = List.of(
                novaCategoria("motor", "Motor", "FaCogs"),
                novaCategoria("suspensao", "Suspensão", "FaCompressArrowsAlt"),
                novaCategoria("freios", "Freios", "FaStopCircle"),
                novaCategoria("eletrica", "Elétrica", "FaBolt"),
                novaCategoria("iluminacao", "Iluminação", "FaLightbulb"),
                novaCategoria("arrefecimento", "Arrefecimento", "FaFan"),
                novaCategoria("direcao", "Direção", "FaCompass"),
                novaCategoria("escapamento", "Escapamento", "FaSmog"),
                novaCategoria("lubrificantes", "Lubrificantes", "FaOilCan"),
                novaCategoria("acessorios", "Acessórios", "FaShoppingBag")
        );
        categoriaRepository.saveAll(categorias);
    }

    private Categoria novaCategoria(String slug, String name, String icon) {
        Categoria c = new Categoria();
        c.setSlug(slug);
        c.setName(name);
        c.setIcon(icon);
        return c;
    }

    /**
     * Sincroniza de forma idempotente as principais montadoras e modelos do mercado brasileiro.
     * Não duplica registros já existentes e adiciona automaticamente novos modelos em bancos já populados.
     */
    private void sincronizarMontadorasEModelos() {
        Map<String, List<String>> catalogo = new LinkedHashMap<>();
        catalogo.put("Chevrolet", List.of(
                "Onix", "Onix Plus", "Prisma", "Corsa", "Celta", "Classic", "Agile", "Cobalt",
                "Cruze", "Spin", "Tracker", "Montana", "S10", "Trailblazer", "Vectra", "Astra",
                "Meriva", "Zafira", "Equinox", "Camaro"));
        catalogo.put("Volkswagen", List.of(
                "Gol", "Polo", "Virtus", "Voyage", "Fox", "CrossFox", "SpaceFox", "Up!",
                "Golf", "Jetta", "Nivus", "T-Cross", "Taos", "Tiguan", "Saveiro", "Amarok",
                "Parati", "Santana", "Passat", "Fusca", "Kombi"));
        catalogo.put("Fiat", List.of(
                "Uno", "Palio", "Siena", "Grand Siena", "Strada", "Toro", "Argo", "Cronos",
                "Mobi", "Pulse", "Fastback", "Punto", "Bravo", "Linea", "Stilo", "Idea",
                "Doblo", "Fiorino", "Ducato"));
        catalogo.put("Ford", List.of(
                "Ka", "Ka Sedan", "Fiesta", "New Fiesta", "Focus", "EcoSport", "Fusion",
                "Ranger", "Territory", "Bronco Sport", "Maverick", "Edge", "Transit", "Courier"));
        catalogo.put("Toyota", List.of(
                "Corolla", "Corolla Cross", "Yaris", "Etios", "Hilux", "SW4", "RAV4",
                "Camry", "Prius"));
        catalogo.put("Honda", List.of(
                "Civic", "City", "Fit", "HR-V", "WR-V", "CR-V", "Accord", "ZR-V"));
        catalogo.put("Hyundai", List.of(
                "HB20", "HB20S", "Creta", "Tucson", "ix35", "i30", "Elantra", "Azera",
                "Santa Fe", "HR"));
        catalogo.put("Renault", List.of(
                "Sandero", "Logan", "Kwid", "Duster", "Oroch", "Captur", "Kardian",
                "Clio", "Megane", "Fluence", "Master", "Kangoo"));
        catalogo.put("Nissan", List.of(
                "March", "Versa", "Kicks", "Sentra", "Frontier", "Livina", "Tiida", "X-Trail"));
        catalogo.put("Jeep", List.of(
                "Renegade", "Compass", "Commander", "Wrangler", "Grand Cherokee", "Cherokee"));
        catalogo.put("Peugeot", List.of(
                "208", "2008", "3008", "308", "408", "206", "207", "307", "Partner", "Boxer", "Expert"));
        catalogo.put("Citroën", List.of(
                "C3", "C3 Aircross", "C4", "C4 Cactus", "C4 Lounge", "C4 Pallas", "Basalt",
                "Aircross", "Berlingo", "Jumper", "Jumpy"));
        catalogo.put("Mitsubishi", List.of(
                "L200 Triton", "Pajero Sport", "Pajero TR4", "Outlander", "ASX", "Eclipse Cross", "Lancer"));
        catalogo.put("Kia", List.of(
                "Sportage", "Cerato", "Soul", "Picanto", "Sorento", "Seltos", "Stonic", "Bongo"));
        catalogo.put("BMW", List.of(
                "Série 1", "Série 2", "Série 3", "Série 4", "Série 5", "X1", "X2", "X3",
                "X4", "X5", "X6", "Z4", "M3"));
        catalogo.put("Mercedes-Benz", List.of(
                "Classe A", "Classe B", "Classe C", "Classe E", "CLA", "GLA", "GLB", "GLC",
                "GLE", "Sprinter"));
        catalogo.put("Audi", List.of(
                "A1", "A3", "A4", "A5", "A6", "Q3", "Q5", "Q7", "Q8", "TT", "RS3"));
        catalogo.put("Porsche", List.of(
                "911", "Cayenne", "Macan", "Panamera", "718 Boxster", "718 Cayman", "Taycan"));
        catalogo.put("Caoa Chery", List.of(
                "Tiggo 2", "Tiggo 3x", "Tiggo 5x", "Tiggo 7", "Tiggo 8", "Arrizo 6"));
        catalogo.put("BYD", List.of(
                "Dolphin", "Dolphin Mini", "Song Plus", "Yuan Plus", "Seal", "King"));
        catalogo.put("RAM", List.of(
                "Rampage", "RAM 1500", "RAM 2500", "RAM 3500"));
        catalogo.put("Volvo", List.of(
                "XC40", "XC60", "XC90", "EX30", "S60"));
        catalogo.put("Land Rover", List.of(
                "Range Rover Evoque", "Discovery Sport", "Defender", "Range Rover Velar"));
        catalogo.put("Suzuki", List.of(
                "Jimny", "Jimny Sierra", "Vitara", "S-Cross", "Grand Vitara", "Swift"));

        int novasMontadoras = 0;
        int novosModelos = 0;

        for (Map.Entry<String, List<String>> entry : catalogo.entrySet()) {
            String nomeMontadora = entry.getKey();
            String slug = slugify(nomeMontadora);

            Montadora montadora = montadoraRepository.findBySlug(slug)
                    .or(() -> montadoraRepository.findByNameIgnoreCase(nomeMontadora))
                    .orElse(null);

            if (montadora == null) {
                montadora = new Montadora();
                montadora.setSlug(slug);
                montadora.setName(nomeMontadora);
                montadora = montadoraRepository.save(montadora);
                novasMontadoras++;
            }

            for (String nomeModelo : entry.getValue()) {
                if (!modeloVeiculoRepository.existsByMontadoraIdAndNomeIgnoreCase(montadora.getId(), nomeModelo)) {
                    ModeloVeiculo modelo = new ModeloVeiculo();
                    modelo.setMontadora(montadora);
                    modelo.setNome(nomeModelo);
                    modeloVeiculoRepository.save(modelo);
                    novosModelos++;
                }
            }
        }

        if (novasMontadoras > 0 || novosModelos > 0) {
            log.info("Catálogo automotivo sincronizado: +{} montadora(s), +{} modelo(s).", novasMontadoras, novosModelos);
        }
    }

    private void sincronizarOpcoesAplicacao() {
        List<String> motorizacoes = List.of(
                "Todas as motorizações",
                "1.0 8V",
                "1.0 12V (3 Cilindros)",
                "1.0 16V",
                "1.0 Flex",
                "1.0 Fire / Fire Evo",
                "1.0 Firefly",
                "1.0 Turbo (TSI / T-GDI / T200 / CSS)",
                "1.2 Turbo",
                "1.3 Firefly",
                "1.3 Turbo (T270 / TCe)",
                "1.4 8V",
                "1.4 Flex (SPE/4 / Fire)",
                "1.4 Turbo (TSI / T-Jet / Ecotec)",
                "1.5 16V",
                "1.5 Flex (i-VTEC / Sigma / Dragon)",
                "1.5 Turbo",
                "1.6 8V (EA111 / Zetec)",
                "1.6 16V (EA211 / MSI / SCe / E.torQ)",
                "1.6 Turbo (THP / T-GDI)",
                "1.8 16V (E.torQ / i-VTEC / Ecotec / VVT-i)",
                "1.8 Turbo",
                "2.0 16V (Duratec / VVT-i / Nu / Flex)",
                "2.0 Turbo (TSI / TFSI / TwinPower / Hurricane)",
                "2.0 Turbodiesel",
                "2.2 Diesel",
                "2.4 16V",
                "2.5 Flex / Diesel",
                "2.8 Turbodiesel",
                "3.0 V6",
                "3.0 Turbo / Biturbo",
                "3.2 Diesel",
                "3.6 V6",
                "4.0 V8",
                "Híbrido (HEV / PHEV)",
                "Elétrico (EV)"
        );

        List<String> versoes = List.of(
                "Todas as versões",
                "Base / Entrada",
                "LS",
                "LT",
                "LTZ",
                "Premier",
                "RS",
                "Activ",
                "Midnight",
                "Joy",
                "Trend / Trendline",
                "Comfortline",
                "Highline",
                "GTS",
                "GTI",
                "R-Line",
                "Robust",
                "Track",
                "Drive",
                "Trekking",
                "Way",
                "Attractive",
                "Essence",
                "Precision",
                "Sporting",
                "Volcano",
                "Ranch",
                "Ultra",
                "GLi",
                "XEi",
                "Altis",
                "GR-Sport",
                "LX",
                "EX",
                "EXL",
                "Touring",
                "Sport",
                "Limited",
                "Longitude",
                "Trailhawk",
                "Cabine Simples",
                "Cabine Estendida",
                "Cabine Dupla",
                "Hatch",
                "Sedan",
                "SUV",
                "SW / Perua",
                "Furgão / Van"
        );

        List<String> sistemas = List.of(
                "Com ABS",
                "Sem ABS",
                "Câmbio Manual",
                "Câmbio Automático",
                "Câmbio Automatizado / CVT",
                "Direção Hidráulica",
                "Direção Elétrica",
                "Direção Mecânica",
                "Com Ar-Condicionado",
                "Sem Ar-Condicionado",
                "Tração 4x2",
                "Tração 4x4 / AWD",
                "Freio a Disco Dianteiro",
                "Freio a Disco Traseiro",
                "Freio a Tambor Traseiro",
                "Com Airbag",
                "Sem Airbag",
                "Eixo Dianteiro",
                "Eixo Traseiro",
                "Lado Esquerdo (Motorista)",
                "Lado Direito (Passageiro)",
                "4 Portas",
                "2 Portas"
        );

        int inseridas = 0;
        inseridas += inserirOpcoesSeAusentes(OpcaoVeiculo.TIPO_MOTORIZACAO, motorizacoes);
        inseridas += inserirOpcoesSeAusentes(OpcaoVeiculo.TIPO_VERSAO, versoes);
        inseridas += inserirOpcoesSeAusentes(OpcaoVeiculo.TIPO_SISTEMA, sistemas);

        if (inseridas > 0) {
            log.info("Opções de aplicação (motorizações, versões e sistemas) sincronizadas: +{} registro(s).", inseridas);
        }
    }

    private int inserirOpcoesSeAusentes(String tipo, List<String> valores) {
        int count = 0;
        for (String valor : valores) {
            if (!opcaoVeiculoRepository.existsByTipoAndValorIgnoreCase(tipo, valor)) {
                opcaoVeiculoRepository.save(new OpcaoVeiculo(tipo, valor));
                count++;
            }
        }
        return count;
    }

    private String slugify(String texto) {
        String semAcento = Normalizer.normalize(texto.trim().toLowerCase(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return semAcento.replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }
}
