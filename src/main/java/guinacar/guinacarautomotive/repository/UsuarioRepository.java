package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Role;
import guinacar.guinacarautomotive.model.Usuario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    List<Usuario> findByAtivoTrue();

    @Query("""
            SELECT u FROM Usuario u
            WHERE u.ativo = true
              AND (u.mecanico = true OR u.role IN (guinacar.guinacarautomotive.model.Role.ADMIN, guinacar.guinacarautomotive.model.Role.FUNCIONARIO))
            ORDER BY u.mecanico DESC, u.nome ASC
            """)
    List<Usuario> findEquipeOficinaAtiva();

    Optional<Usuario> findByEmail(String email);

    Optional<Usuario> findByEmailIgnoreCase(String email);

    Optional<Usuario> findByCpf(String cpf);

    Optional<Usuario> findByCnpj(String cnpj);

    boolean existsByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByCpf(String cpf);

    boolean existsByCnpj(String cnpj);

    boolean existsByRole(Role role);

    Optional<Usuario> findByTokenRecuperacaoSenha(String token);

    long countByRole(Role role);

    long countByRoleIn(Collection<Role> roles);

    @Query("""
            SELECT u FROM Usuario u
            WHERE u.role IN :roles
              AND (u.email IS NULL OR LOWER(u.email) <> 'consumidor.final@guinacar.com.br')
              AND (
                  :busca = ''
                  OR LOWER(u.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.razaoSocial, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.email, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR COALESCE(u.cpf, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.telefone, '') LIKE CONCAT('%', :busca, '%')
                  OR LOWER(COALESCE(u.cargo, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR (:buscaDigitos <> '' AND (
                      COALESCE(u.cpf, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.telefone, '') LIKE CONCAT('%', :buscaDigitos, '%')
                  ))
              )
            """)
    Page<Usuario> buscarAdminTodos(
            @Param("roles") Collection<Role> roles,
            @Param("busca") String busca,
            @Param("buscaDigitos") String buscaDigitos,
            Pageable pageable
    );

    @Query("""
            SELECT u FROM Usuario u
            WHERE u.role IN :roles
              AND u.ativo = :ativo
              AND (u.email IS NULL OR LOWER(u.email) <> 'consumidor.final@guinacar.com.br')
              AND (
                  :busca = ''
                  OR LOWER(u.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.razaoSocial, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.email, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR COALESCE(u.cpf, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.telefone, '') LIKE CONCAT('%', :busca, '%')
                  OR LOWER(COALESCE(u.cargo, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR (:buscaDigitos <> '' AND (
                      COALESCE(u.cpf, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.telefone, '') LIKE CONCAT('%', :buscaDigitos, '%')
                  ))
              )
            """)
    Page<Usuario> buscarAdminPorStatus(
            @Param("roles") Collection<Role> roles,
            @Param("ativo") boolean ativo,
            @Param("busca") String busca,
            @Param("buscaDigitos") String buscaDigitos,
            Pageable pageable
    );

    default Page<Usuario> buscarAdmin(
            Collection<Role> roles,
            Boolean ativo,
            String busca,
            Pageable pageable
    ) {
        String termo = busca != null ? busca.trim() : "";
        String termoDig = termo.replaceAll("\\D", "");
        return ativo == null
                ? buscarAdminTodos(roles, termo, termoDig, pageable)
                : buscarAdminPorStatus(roles, ativo, termo, termoDig, pageable);
    }

    @Query("""
            SELECT u FROM Usuario u
            WHERE (u.email IS NULL OR LOWER(u.email) <> 'consumidor.final@guinacar.com.br')
              AND (
                  :busca = ''
                  OR LOWER(u.nome) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.razaoSocial, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(u.email, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR COALESCE(u.cpf, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :busca, '%')
                  OR COALESCE(u.telefone, '') LIKE CONCAT('%', :busca, '%')
                  OR (:buscaDigitos <> '' AND (
                      COALESCE(u.cpf, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.cnpj, '') LIKE CONCAT('%', :buscaDigitos, '%')
                      OR COALESCE(u.telefone, '') LIKE CONCAT('%', :buscaDigitos, '%')
                  ))
              )
            ORDER BY u.nome ASC
            """)
    List<Usuario> buscarClientesPdv(
            @Param("busca") String busca,
            @Param("buscaDigitos") String buscaDigitos,
            Pageable pageable
    );

    @Query("""
            SELECT u FROM Usuario u
            WHERE u.ativo = true
              AND u.role = guinacar.guinacarautomotive.model.Role.USER
              AND u.email IS NOT NULL
              AND TRIM(u.email) <> ''
              AND LOWER(u.email) <> 'consumidor.final@guinacar.com.br'
            ORDER BY u.nome ASC
            """)
    List<Usuario> findClientesClubeGuinacar();

    @Query("""
            SELECT COUNT(u) FROM Usuario u
            WHERE u.ativo = true
              AND u.role = guinacar.guinacarautomotive.model.Role.USER
              AND u.email IS NOT NULL
              AND TRIM(u.email) <> ''
              AND LOWER(u.email) <> 'consumidor.final@guinacar.com.br'
            """)
    long countClientesClubeGuinacar();
}
