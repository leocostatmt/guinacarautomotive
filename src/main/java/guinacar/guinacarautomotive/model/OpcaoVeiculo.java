package guinacar.guinacarautomotive.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Catálogo persistido de opções selecionáveis para fichas de aplicação de veículos:
 * MOTORIZACAO (ex.: 1.0 Turbo TSI, 1.6 EA111),
 * VERSAO (ex.: LTZ, Highline, Cabine Dupla),
 * SISTEMA (ex.: Com ABS, Câmbio Automático, Direção Hidráulica).
 */
@Entity
@Table(name = "opcoes_veiculo", uniqueConstraints = @UniqueConstraint(columnNames = {"tipo", "valor"}))
public class OpcaoVeiculo {

    public static final String TIPO_MOTORIZACAO = "MOTORIZACAO";
    public static final String TIPO_VERSAO = "VERSAO";
    public static final String TIPO_SISTEMA = "SISTEMA";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(nullable = false, length = 120)
    private String valor;

    public OpcaoVeiculo() {
    }

    public OpcaoVeiculo(String tipo, String valor) {
        this.tipo = tipo;
        this.valor = valor;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public String getValor() {
        return valor;
    }

    public void setValor(String valor) {
        this.valor = valor;
    }
}
