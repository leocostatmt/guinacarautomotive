package guinacar.guinacarautomotive.controller;

import guinacar.guinacarautomotive.service.AdminExportService;
import guinacar.guinacarautomotive.service.AdminExportService.ExportFile;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/exportar")
@PreAuthorize("hasRole('ADMIN')")
public class AdminExportController {

    private final AdminExportService adminExportService;

    public AdminExportController(AdminExportService adminExportService) {
        this.adminExportService = adminExportService;
    }

    @GetMapping("/{modulo}")
    public ResponseEntity<byte[]> exportar(
            @PathVariable("modulo") String modulo,
            @RequestParam(defaultValue = "xlsx") String formato,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(required = false, defaultValue = "TODOS") String canal,
            @RequestParam(required = false, defaultValue = "TODOS") String terminal
    ) {
        ExportFile file = adminExportService.exportar(modulo, formato, inicio, fim, canal, terminal);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file.filename() + "\"")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.bytes().length)
                .body(file.bytes());
    }
}
