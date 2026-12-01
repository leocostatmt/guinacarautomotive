package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.InscritoNewsletter;
import guinacar.guinacarautomotive.model.MensagemContato;
import guinacar.guinacarautomotive.model.ModeloVeiculo;
import guinacar.guinacarautomotive.model.Montadora;
import guinacar.guinacarautomotive.repository.InscritoNewsletterRepository;
import guinacar.guinacarautomotive.repository.MensagemContatoRepository;
import guinacar.guinacarautomotive.repository.ModeloVeiculoRepository;
import guinacar.guinacarautomotive.repository.MontadoraRepository;
import guinacar.guinacarautomotive.service.EmailService;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api")
public class PublicController {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^\\S+@\\S+\\.\\S+$");

    private final MontadoraRepository montadoraRepository;
    private final ModeloVeiculoRepository modeloVeiculoRepository;
    private final MensagemContatoRepository mensagemContatoRepository;
    private final InscritoNewsletterRepository newsletterRepository;
    private final EmailService emailService;

    public PublicController(
            MontadoraRepository montadoraRepository,
            ModeloVeiculoRepository modeloVeiculoRepository,
            MensagemContatoRepository mensagemContatoRepository,
            InscritoNewsletterRepository newsletterRepository,
            EmailService emailService
    ) {
        this.montadoraRepository = montadoraRepository;
        this.modeloVeiculoRepository = modeloVeiculoRepository;
        this.mensagemContatoRepository = mensagemContatoRepository;
        this.newsletterRepository = newsletterRepository;
        this.emailService = emailService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "guinacarautomotive",
                "timestamp", Instant.now().toString()
        ));
    }

    /**
     * Lista pública de montadoras e seus modelos cadastrados no banco
     * para o filtro inteligente por veículo no Catálogo da loja.
     */
    @GetMapping("/veiculos/montadoras")
    public ResponseEntity<List<Map<String, Object>>> listarMontadorasPublicas() {
        List<Montadora> montadoras = montadoraRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));
        List<Map<String, Object>> resposta = montadoras.stream().map(m -> {
            List<Map<String, Object>> modelos = modeloVeiculoRepository.findByMontadoraId(m.getId())
                    .stream()
                    .sorted(Comparator.comparing(ModeloVeiculo::getNome, String.CASE_INSENSITIVE_ORDER))
                    .map(mod -> {
                        Map<String, Object> item = new LinkedHashMap<>();
                        item.put("id", mod.getId());
                        item.put("nome", mod.getNome());
                        return item;
                    })
                    .toList();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", m.getId());
            row.put("slug", m.getSlug());
            row.put("name", m.getName());
            row.put("modelos", modelos);
            return row;
        }).toList();

        return ResponseEntity.ok(resposta);
    }

    @PostMapping("/contato")
    public ResponseEntity<Map<String, Object>> enviarContato(@RequestBody Map<String, String> body) {
        String nome = body != null && body.get("nome") != null ? body.get("nome").trim() : "";
        String email = body != null && body.get("email") != null ? body.get("email").trim() : "";
        String mensagem = body != null && body.get("mensagem") != null ? body.get("mensagem").trim() : "";

        if (nome.length() < 2) {
            throw new RegraNegocioException("Informe seu nome para enviar a mensagem.");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new RegraNegocioException("Informe um e-mail válido.");
        }
        if (mensagem.length() < 10) {
            throw new RegraNegocioException("Escreva uma mensagem com pelo menos 10 caracteres.");
        }

        MensagemContato registro = new MensagemContato();
        registro.setNome(nome);
        registro.setEmail(email);
        registro.setMensagem(mensagem);
        MensagemContato salvo = mensagemContatoRepository.save(registro);

        emailService.enviarEmailContatoRecebido(salvo);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "protocolo", salvo.getId(),
                "message", "Mensagem recebida! Protocolo #" + salvo.getId() + ". Nossa equipe responderá em breve."
        ));
    }

    @PostMapping("/newsletter")
    public ResponseEntity<Map<String, Object>> inscreverNewsletter(@RequestBody Map<String, String> body) {
        String email = body != null && body.get("email") != null ? body.get("email").trim().toLowerCase() : "";
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new RegraNegocioException("Informe um e-mail válido para assinar a newsletter.");
        }

        if (newsletterRepository.existsByEmailIgnoreCase(email)) {
            return ResponseEntity.ok(Map.of(
                    "subscribed", true,
                    "message", "Este e-mail já está inscrito nas novidades da GuinaCar!"
            ));
        }

        newsletterRepository.save(new InscritoNewsletter(email));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "subscribed", true,
                "message", "Inscrição confirmada! Você receberá nossas novidades automotivas."
        ));
    }
}
