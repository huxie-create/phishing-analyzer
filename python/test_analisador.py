import unittest
import subprocess
import sys
from pathlib import Path

from analisar_phishing import (
    calcular_pontuacao,
    classificar_risco,
    ler_email,
)


class TestClassificarRisco(unittest.TestCase):

    def test_risco_alto(self):
        resultado = classificar_risco(10)
        self.assertEqual(resultado, "ALTO RISCO")

    def test_risco_medio(self):
        resultado = classificar_risco(3)
        self.assertEqual(resultado, "MÉDIO RISCO")

    def test_risco_baixo(self):
        resultado = classificar_risco(0)
        self.assertEqual(resultado, "BAIXO RISCO")

    def test_pontuacao_completa(self):
        resultado = calcular_pontuacao(
            "empresa-exemplo.example",
            "empresa-exemplo-support.example",
            ["urgente"],
            ["senha"],
            ["spf=fail"],
            True
        )

        self.assertEqual(resultado, 10)

    def test_leitura_de_arquivo_txt(self):
        texto = ler_email(Path("email_ficticio.txt"))
        self.assertIn("notificacoes@empresa-exemplo.example", texto)

    def test_leitura_de_arquivo_eml(self):
        texto = ler_email(Path("email_ficticio.eml"))
        self.assertIn("notificacoes@empresa-exemplo.example", texto)
        self.assertIn("spf=fail", texto)

    def test_relatorio_contem_evidencias(self):
        resultado = subprocess.run(
            [sys.executable, "analisar_phishing.py", "email_ficticio.eml"],
            capture_output=True,
            text=True,
            check=False
        )

        self.assertEqual(resultado.returncode, 0)

        relatorio = Path(
            "relatorio_email_ficticio.md"
        ).read_text(encoding="utf-8")

        self.assertIn("## Evidências", relatorio)
        self.assertIn("Domínios divergentes", relatorio)
        self.assertIn("Falha de autenticação", relatorio)


if __name__ == "__main__":
    unittest.main()
