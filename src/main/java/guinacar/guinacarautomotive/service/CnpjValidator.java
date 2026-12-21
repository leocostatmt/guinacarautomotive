package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import org.springframework.stereotype.Component;

/**
 * Validação oficial de CNPJ (14 dígitos + dígitos verificadores módulo 11 — Receita Federal).
 */
@Component
public class CnpjValidator {

    private static final int[] PESOS_1 = {5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};
    private static final int[] PESOS_2 = {6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};

    public boolean isValido(String cnpjRaw) {
        if (cnpjRaw == null) return false;
        String cnpj = cnpjRaw.replaceAll("\\D", "");
        if (cnpj.length() != 14) return false;
        if (cnpj.chars().distinct().count() == 1) return false;

        int soma1 = 0;
        for (int i = 0; i < 12; i++) {
            soma1 += (cnpj.charAt(i) - '0') * PESOS_1[i];
        }
        int resto1 = soma1 % 11;
        int digito1 = resto1 < 2 ? 0 : 11 - resto1;
        if (digito1 != (cnpj.charAt(12) - '0')) return false;

        int soma2 = 0;
        for (int i = 0; i < 13; i++) {
            soma2 += (cnpj.charAt(i) - '0') * PESOS_2[i];
        }
        int resto2 = soma2 % 11;
        int digito2 = resto2 < 2 ? 0 : 11 - resto2;
        return digito2 == (cnpj.charAt(13) - '0');
    }

    public void validarOuLancar(String cnpjRaw) {
        if (!isValido(cnpjRaw)) {
            throw new RegraNegocioException("CNPJ inválido. Verifique os 14 dígitos informados.");
        }
    }
}
