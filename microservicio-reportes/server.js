import express from 'express';
import cors from 'cors';
import PDFDocument from 'pdfkit-table';
import ExcelJS from 'exceljs';

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Permitir payloads de datos grandes

/**
 * Endpoints
 */

// Health check
app.get('/', (req, res) => {
    res.json({ message: 'GymTrack Report Microservice Running...' });
});

const exportPdf = async (req, res) => {
    try {
        const { transactions, summary } = req.body;
        console.log(`[POST /api/export/pdf] Received request with ${transactions?.length || 0} transactions`);

        if (!transactions || !summary) {
            console.error('Missing data in request');
            return res.status(400).json({ error: 'Missing data' });
        }

        const doc = new PDFDocument({ margin: 40, size: 'A4' });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=reporte.pdf');

        doc.pipe(res);

        // Header
        doc.fontSize(22).fillColor('#ff8c42').text('GYMTRACK', { align: 'center' });
        doc.fontSize(14).fillColor('#333333').text('Reporte Financiero', { align: 'center' });
        doc.moveDown(2);

        // Summary
        doc.fontSize(12).fillColor('#000000');
        const fmt = (n) => Number(n || 0).toLocaleString('es-CO');
        // Resumen basado solo en transacciones reales de clientes registrados
        doc.fillColor('#2ecc71').text(`Ingresos completados: $${fmt(summary.totalIngresos)} (${summary.pagosCompletados ?? 0} pagos)`);
        doc.fillColor('#ff8c42').text(`Pendiente por validar: $${fmt(summary.pendiente)} (${summary.pagosPendientes ?? 0} pagos)`);
        doc.fillColor('#e74c3c').text(`Rechazados: $${fmt(summary.rechazado)} (${summary.pagosRechazados ?? 0} pagos)`);
        doc.fillColor('#000000').text(`Ticket promedio: $${fmt(summary.ticketPromedio)}`);
        if (summary.filtro && summary.filtro !== 'Todos') {
            doc.fillColor('#666666').text(`Detalle filtrado por estado: ${summary.filtro}`);
        }
        doc.moveDown(2);

        // Table
        const table = {
            title: "Detalle de Transacciones",
            headers: ["Miembro", "Concepto", "Monto", "Metodo", "Fecha", "Estado"],
            rows: transactions.map(t => [
                t.Miembro,
                t.Concepto,
                `$${parseFloat(t.Monto || 0).toLocaleString()}`,
                t.Metodo || 'N/A',
                t.Fecha || 'S/F',
                t.Estado || 'Desc.'
            ]),
        };

        await doc.table(table, {
            prepareHeader: () => doc.font("Helvetica-Bold").fontSize(9),
            prepareRow: () => doc.font("Helvetica").fontSize(9).fillColor('#444444')
        });

        doc.end();
    } catch (error) {
        console.error('Error generating PDF:', error);
        if (!res.headersSent) res.status(500).send('Error generating PDF');
    }
};

const exportExcel = async (req, res) => {
    try {
        const { transactions, summary } = req.body;

        if (!transactions || !summary) {
            return res.status(400).json({ error: 'Missing data' });
        }

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Finanzas');

        // Styles
        sheet.getColumn(1).width = 30;
        sheet.getColumn(2).width = 30;
        sheet.getColumn(3).width = 15;
        sheet.getColumn(4).width = 15;
        sheet.getColumn(5).width = 15;
        sheet.getColumn(6).width = 15;

        // Header Summary
        sheet.addRow(['REPORTE FINANCIERO', 'VALOR']).font = { bold: true };
        sheet.addRow(['Ingresos completados', Number(summary.totalIngresos || 0)]);
        sheet.addRow(['Pagos completados', Number(summary.pagosCompletados || 0)]);
        sheet.addRow(['Pendiente por validar', Number(summary.pendiente || 0)]);
        sheet.addRow(['Pagos pendientes', Number(summary.pagosPendientes || 0)]);
        sheet.addRow(['Rechazados', Number(summary.rechazado || 0)]);
        sheet.addRow(['Pagos rechazados', Number(summary.pagosRechazados || 0)]);
        sheet.addRow(['Ticket promedio', Number(summary.ticketPromedio || 0)]);
        if (summary.filtro && summary.filtro !== 'Todos') {
            sheet.addRow(['Detalle filtrado por estado', summary.filtro]);
        }

        sheet.addRow(['']);

        // Transaction Headers
        const headerRow = sheet.addRow(["Miembro", "Concepto", "Monto", "Método", "Fecha", "Estado"]);
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        headerRow.eachCell(cell => {
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFFF8C42' }
            };
        });

        // Loop rows
        transactions.forEach(t => {
            sheet.addRow([t.Miembro, t.Concepto, parseFloat(t.Monto || 0), t.Metodo || '-', t.Fecha || '-', t.Estado || '-']);
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=reporte.xlsx');

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error('Error generating Excel:', error);
        if (!res.headersSent) res.status(500).send('Error generating Excel');
    }
};

// Rutas originales + rutas bajo el prefijo que enruta el API Gateway (/api/reportes)
app.post('/api/export/pdf', exportPdf);
app.post('/api/export/excel', exportExcel);
app.post('/api/reportes/pdf', exportPdf);
app.post('/api/reportes/excel', exportExcel);
app.get('/api/reportes/health', (req, res) => res.json({ status: 'ok', service: 'Reportes' }));

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`[GymTrack Reportes] Microservicio escuchando en el puerto ${PORT}`));
