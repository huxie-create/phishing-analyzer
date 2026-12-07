"""Baixa somente as amostras públicas fixadas. Não envia e-mails nem abre seus links."""
import hashlib, io, json, os, pathlib, tarfile, urllib.parse, urllib.request
here=pathlib.Path(__file__).resolve().parent
protocol_bytes=(here/'protocolo.json').read_bytes()
sha=lambda data:hashlib.sha256(data).hexdigest()
if sha(protocol_bytes)!=(here/'protocolo.sha256').read_text().strip(): raise ValueError('Protocolo alterado')
protocol=json.loads(protocol_bytes)
cache=pathlib.Path(os.environ.get('PHISHING_CORPUS_DIR',str(here/'.cache'))).resolve()
cache.mkdir(parents=True,exist_ok=True)
archives={}
def fetch(url):
    parsed=urllib.parse.urlsplit(url)
    if parsed.scheme!='https' or parsed.hostname not in {'raw.githubusercontent.com','spamassassin.apache.org'}: raise ValueError('Origem não permitida')
    with urllib.request.urlopen(url,timeout=30) as response: data=response.read(10_000_001)
    if len(data)>10_000_000: raise ValueError('Arquivo grande demais')
    return data
for case in protocol['cases']:
    if not case['kind'].endswith('real'): continue
    destination=(cache/case['file']).resolve()
    if destination.parent!=cache: raise ValueError('Caminho inválido')
    if destination.exists() and sha(destination.read_bytes())==case['sha256']: continue
    if case['kind']=='phishing real': raw=fetch(case['download'])
    else:
        url=case['source']
        if url not in archives: archives[url]=fetch(url)
        archive=archives[url]
        if sha(archive)!=case['archiveSHA256']: raise ValueError('Arquivo TAR alterado')
        with tarfile.open(fileobj=io.BytesIO(archive),mode='r:bz2') as tar:
            member=tar.getmember(case['archiveMember'])
            if not member.isfile() or member.size>2_097_152: raise ValueError('Membro inválido')
            raw=tar.extractfile(member).read()
    if sha(raw)!=case['sha256']: raise ValueError('Hash incorreto: '+case['id'])
    destination.write_bytes(raw)
print('20 mensagens reais disponíveis; hashes verificados. Nenhum conteúdo executado.')


