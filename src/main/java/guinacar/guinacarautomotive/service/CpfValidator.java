package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.exception.RegraNegocioException;
import org.springframework.stereotype.Component;

/**
 * Validação real de CPF pelos dígitos verificadores (Receita Federal).
 */
@Component
public class CpfValidator {

    public boolean isValido(String cpfRaw) {
        if (cpfRaw == null) return false;
        String cpf = cpfRaw.replaceAll("\\D", "");
        if (cpf.length() != 11) return false;
        // Rejeita sequências repetidas (00000000000, 11111111111, etc.)
        if (cpf.chars().distinct().count() == 1) return false;

        int soma1 = 0;
        for (int i = 0; i < 9; i++) {
            soma1 += (cpf.charAt(i) - '0') * (10 - i);
        }
        int digito1 = 11 - (soma1 % 11);
        if (digito1 >= 10) digito1 = 0;
        if (digito1 != (cpf.charAt(9) - '0')) return false;

        int soma2 = 0;
        for (int i = 0; i < 10; i++) {
            soma2 += (cpf.charAt(i) - '0') * (11 - i);
        }
        int digito2 = 11 - (soma2 % 11);
        if (digito2 >= 10) digito2 = 0;
        return digito2 == (cpf.charAt(10) - '0');
    }

    public void validarOuLancar(String cpfRaw) {
        if (!isValido(cpfRaw)) {
            throw new RegraNegocioException("CPF inválido. Verifique os dígitos informados.");
        }
    }
}
