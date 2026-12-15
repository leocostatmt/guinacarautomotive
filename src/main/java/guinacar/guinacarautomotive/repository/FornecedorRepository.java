package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.Fornecedor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FornecedorRepository extends JpaRepository<Fornecedor, Long> {

    Optional<Fornecedor> findByCnpj(String cnpj);

    boolean existsByCnpj(String cnpj);

    boolean existsByCnpjAndIdNot(String cnpj, Long id);

    List<Fornecedor> findByAtivoTrueOrderByRazaoSocialAsc();

    @Query("""
            SELECT f FROM Fornecedor f
            WHERE (:ativo IS NULL OR f.ativo = :ativo)
              AND (
                  :busca IS NULL OR :busca = ''
                  OR LOWER(f.razaoSocial) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(f.nomeFantasia, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR COALESCE(f.cnpj, '') LIKE CONCAT('%', :busca, '%')
                  OR LOWER(COALESCE(f.contatoNome, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(f.email, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                  OR LOWER(COALESCE(f.cidade, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
              )
            """)
    Page<Fornecedor> buscarAdmin(
            @Param("ativo") Boolean ativo,
            @Param("busca") String busca,
            Pageable pageable
    );
}
