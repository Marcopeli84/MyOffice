import zipfile
src=zipfile.ZipFile('shots/blank.docx'); files={n:src.read(n).decode() for n in src.namelist()}
d=files['word/document.xml']
d=d.replace('<w:pgSz w:h="15840" w:w="12240"/>','<w:pgSz w:h="16838" w:w="11906"/>').replace('w:bottom="1440"','w:bottom="1134"').replace('w:left="1440"','w:left="1134"').replace('w:right="1440"','w:right="1134"').replace('w:top="1440"','w:top="1417"').replace('w:footer="720"','w:footer="708"').replace('w:header="720"','w:header="708"')
files['word/document.xml']=d
files['word/styles.xml']=files['word/styles.xml'].replace('<w:szCs w:val="22"/></w:rPr></w:rPrDefault>','<w:szCs w:val="22"/><w:lang w:val="it-IT"/></w:rPr></w:rPrDefault>')
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
files['word/settings.xml']=f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="{W}"><w:defaultTabStop w:val="708"/></w:settings>'
rels=files['word/_rels/document.xml.rels']
files['word/_rels/document.xml.rels']=rels.replace('</Relationships>','<Relationship Id="rIdSettings1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>')
files['[Content_Types].xml']=files['[Content_Types].xml'].replace('</Types>','<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>')
with zipfile.ZipFile('src/vuoto.docx','w',zipfile.ZIP_DEFLATED) as z:
    for n,v in files.items(): z.writestr(n,v)
print(list(files))
