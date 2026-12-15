package guinacar.guinacarautomotive;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
@EnableAsync
public class GuinacarautomotiveApplication {

	private static final String TIMEZONE_BRASILIA = "America/Sao_Paulo";

	static {
		TimeZone.setDefault(TimeZone.getTimeZone(TIMEZONE_BRASILIA));
	}

	@PostConstruct
	public void configurarTimezone() {
		TimeZone.setDefault(TimeZone.getTimeZone(TIMEZONE_BRASILIA));
	}

	public static void main(String[] args) {
		TimeZone.setDefault(TimeZone.getTimeZone(TIMEZONE_BRASILIA));
		SpringApplication.run(GuinacarautomotiveApplication.class, args);
	}

}
