package guinacar.guinacarautomotive.util;

import java.time.LocalDate;
import java.time.MonthDay;
import java.util.*;

/**
 * Calendário automático de Feriados Nacionais do Brasil (fixos e móveis baseados na Páscoa),
 * sem dependência de API externa.
 */
public final class FeriadosBrasilUtil {

    private FeriadosBrasilUtil() {}

    public record FeriadoNacionalInfo(LocalDate data, String nome, boolean movel) {}

    private static final Map<MonthDay, String> FERIADOS_FIXOS = new LinkedHashMap<>();
    static {
        FERIADOS_FIXOS.put(MonthDay.of(1, 1), "Confraternização Universal");
        FERIADOS_FIXOS.put(MonthDay.of(4, 21), "Tiradentes");
        FERIADOS_FIXOS.put(MonthDay.of(5, 1), "Dia do Trabalho");
        FERIADOS_FIXOS.put(MonthDay.of(9, 7), "Independência do Brasil");
        FERIADOS_FIXOS.put(MonthDay.of(10, 12), "Nossa Senhora Aparecida");
        FERIADOS_FIXOS.put(MonthDay.of(11, 2), "Finados");
        FERIADOS_FIXOS.put(MonthDay.of(11, 15), "Proclamação da República");
        FERIADOS_FIXOS.put(MonthDay.of(11, 20), "Dia da Consciência Negra");
        FERIADOS_FIXOS.put(MonthDay.of(12, 25), "Natal");
    }

    /**
     * Retorna o nome do feriado nacional brasileiro caso a data seja feriado.
     */
    public static Optional<String> obterFeriadoNacional(LocalDate data) {
        if (data == null) return Optional.empty();
        String fixo = FERIADOS_FIXOS.get(MonthDay.from(data));
        if (fixo != null) {
            return Optional.of(fixo);
        }
        LocalDate pascoa = calcularDomingoPascoa(data.getYear());
        if (data.equals(pascoa.minusDays(48))) return Optional.of("Carnaval (Segunda-feira)");
        if (data.equals(pascoa.minusDays(47))) return Optional.of("Carnaval (Terça-feira)");
        if (data.equals(pascoa.minusDays(2))) return Optional.of("Sexta-Feira Santa");
        if (data.equals(pascoa.plusDays(60))) return Optional.of("Corpus Christi");
        return Optional.empty();
    }

    /**
     * Lista todos os feriados nacionais de um ano em ordem cronológica.
     */
    public static List<FeriadoNacionalInfo> listarFeriadosNacionais(int ano) {
        List<FeriadoNacionalInfo> lista = new ArrayList<>();
        for (Map.Entry<MonthDay, String> entry : FERIADOS_FIXOS.entrySet()) {
            lista.add(new FeriadoNacionalInfo(entry.getKey().atYear(ano), entry.getValue(), false));
        }
        LocalDate pascoa = calcularDomingoPascoa(ano);
        lista.add(new FeriadoNacionalInfo(pascoa.minusDays(48), "Carnaval (Segunda-feira)", true));
        lista.add(new FeriadoNacionalInfo(pascoa.minusDays(47), "Carnaval (Terça-feira)", true));
        lista.add(new FeriadoNacionalInfo(pascoa.minusDays(2), "Sexta-Feira Santa", true));
        lista.add(new FeriadoNacionalInfo(pascoa.plusDays(60), "Corpus Christi", true));
        lista.sort(Comparator.comparing(FeriadoNacionalInfo::data));
        return lista;
    }

    /**
     * Algoritmo Gregoriano Anônimo (Meeus/Jones/Butcher) para o Domingo de Páscoa.
     */
    public static LocalDate calcularDomingoPascoa(int ano) {
        int a = ano % 19;
        int b = ano / 100;
        int c = ano % 100;
        int d = b / 4;
        int e = b % 4;
        int f = (b + 8) / 25;
        int g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4;
        int k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int mes = (h + l - 7 * m + 114) / 31;
        int dia = ((h + l - 7 * m + 114) % 31) + 1;
        return LocalDate.of(ano, mes, dia);
    }
}
