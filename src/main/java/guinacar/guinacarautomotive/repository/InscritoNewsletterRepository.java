package guinacar.guinacarautomotive.repository;

import guinacar.guinacarautomotive.model.InscritoNewsletter;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface InscritoNewsletterRepository extends JpaRepository<InscritoNewsletter, Long> {
    Optional<InscritoNewsletter> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
}
