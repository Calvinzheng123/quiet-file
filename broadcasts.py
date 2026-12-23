"""Turn local Lichess CC BY-SA 4.0 exports into an attributed score selection."""
from pathlib import Path
import re,subprocess,sys
for source in map(Path,sys.argv[1:]):
    text=subprocess.check_output(['zstd','-dc',source],text=True)
    records=[]
    for game in re.split(r'(?m)(?=^\[Event ")',text):
        header=dict(re.findall(r'(?m)^\[(\w+) "(.*)"\]$',game))
        event=header.get('BroadcastName','')
        if not re.search(r'FIDE Grand Swiss 2025|Tata Steel .*Masters|^FIDE (Women.s )?Candidates (Tournament )?2024',event,re.I): continue
        if re.search(r'blitz|rapid|tie.?break|playoff',event+' '+header['Event'],re.I): continue
        if 'Tata' in event and int(header['Round'].split('.')[0])>13: continue
        if header['Result']=='*' or not header.get('GameURL','').startswith('https://lichess.org/broadcast/'): continue
        score=game.split('\n\n',1)[1]
        score=re.sub(r'\{[^}]*\}|\d+\.\.\.|\$\d+','',score)
        header.update(Event=event,Date=source.stem[:4]+'.??.??')
        records.append('\n'.join(f'[{key} "{header[key]}"]' for key in ('Event','GameURL','Date','Round','White','Black','Result','WhiteElo','BlackElo','WhiteFideId','BlackFideId') if key in header)+'\n\n'+' '.join(score.split()))
    print(source,len(records))
    if records: Path('data/broadcast-'+source.stem+'.pgn').write_text('\n\n'.join(records)+'\n')
