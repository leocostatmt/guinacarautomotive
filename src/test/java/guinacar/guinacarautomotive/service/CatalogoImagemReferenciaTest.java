package guinacar.guinacarautomotive.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class CatalogoImagemReferenciaTest {

    @Test
    @DisplayName("Deve diferenciar corretamente Filtro de Óleo de Óleo de Motor")
    void deveDiferenciarFiltroDeOleoDeOleoMotor() {
        var filtro = CatalogoImagemReferencia.sugerir("Filtro de Óleo Blindado Tecfil PSL55", "84212300", "lubrificantes");
        var oleo = CatalogoImagemReferencia.sugerir("Óleo Motor 5W30 Sintético Mobil Super 1L", "27101932", "lubrificantes");

        assertEquals("/images/pecas-catalogo/filtro-oleo.jpg", filtro.url());
        assertEquals("/images/pecas-catalogo/oleo-motor.jpg", oleo.url());
    }

    @Test
    @DisplayName("Deve mapear corretamente peças comuns de freio, suspensão, elétrica e transmissão")
    void deveMapearPecasComunsCorretamente() {
        assertEquals("/images/pecas-catalogo/pastilha-freio.jpg",
                CatalogoImagemReferencia.sugerir("Pastilha de Freio Dianteira Cobreq", null, null).url());
        assertEquals("/images/pecas-catalogo/disco-freio.jpg",
                CatalogoImagemReferencia.sugerir("Par Disco de Freio Ventilado Fremax", null, null).url());
        assertEquals("/images/pecas-catalogo/amortecedor.jpg",
                CatalogoImagemReferencia.sugerir("Amortecedor Dianteiro Turbogás Cofap", null, null).url());
        assertEquals("/images/pecas-catalogo/bateria.jpg",
                CatalogoImagemReferencia.sugerir("Bateria Moura 60Ah M60GD", null, null).url());
        assertEquals("/images/pecas-catalogo/vela-ignicao.jpg",
                CatalogoImagemReferencia.sugerir("Jogo de Velas NGK Iridium", null, null).url());
        assertEquals("/images/pecas-catalogo/correia-motor.jpg",
                CatalogoImagemReferencia.sugerir("Kit Correia Dentada + Tensor Gates", null, null).url());
        assertEquals("/images/pecas-catalogo/embreagem.jpg",
                CatalogoImagemReferencia.sugerir("Kit Embreagem Platô e Disco LuK", null, null).url());
        assertEquals("/images/pecas-catalogo/rolamento-cubo.jpg",
                CatalogoImagemReferencia.sugerir("Cubo de Roda com Rolamento SKF", null, null).url());
        assertEquals("/images/pecas-catalogo/iluminacao-farol.jpg",
                CatalogoImagemReferencia.sugerir("Par Lâmpada LED H7 Super Branca", null, null).url());
        assertEquals("/images/pecas-catalogo/arrefecimento.svg",
                CatalogoImagemReferencia.sugerir("Bomba d'Água Urba + Aditivo Radiador", null, null).url());
        assertEquals("/images/pecas-catalogo/palheta-limpador.svg",
                CatalogoImagemReferencia.sugerir("Par Palheta Limpador Para-brisa Silicone", null, null).url());
    }

    @Test
    @DisplayName("Deve usar NCM e categoria como fallback quando nome for genérico")
    void deveUsarNcmECategoriaComoFallback() {
        assertEquals("/images/pecas-catalogo/disco-freio.jpg",
                CatalogoImagemReferencia.sugerir("Peca XYZ 9981", "87083019", null).url());
        assertEquals("/images/pecas-catalogo/vela-ignicao.jpg",
                CatalogoImagemReferencia.sugerir("Componente ABC", "85111000", null).url());
        assertEquals("/images/pecas-catalogo/arrefecimento.svg",
                CatalogoImagemReferencia.sugerir("Item Sem Nome", null, "arrefecimento").url());
        assertEquals("/images/pecas-catalogo/peca-geral.svg",
                CatalogoImagemReferencia.sugerir("Item Genérico", null, null).url());
        assertTrue(CatalogoImagemReferencia.isImagemReferencia("/images/pecas-catalogo/oleo-motor.jpg"));
        assertFalse(CatalogoImagemReferencia.isImagemReferencia("https://cdn.guinacar.com.br/produtos/real.jpg"));
    }
}
