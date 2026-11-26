"""Isolated legacy-catalog upgrade regression; never mounts production data."""
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile

with tempfile.TemporaryDirectory(prefix='fitness-seed-upgrade-') as folder:
    database=Path(folder)/'fixture.db'
    environment=dict(os.environ,DATABASE_URL='file:'+str(database))
    def run(command):
        result=subprocess.run(command,env=environment,capture_output=True,text=True)
        if result.returncode:
            raise RuntimeError('Isolated seed verification failed: '+result.stderr[-1800:])
    run(['npm','run','db:migrate'])
    run(['npm','run','db:seed'])
    with sqlite3.connect(database) as connection:
        connection.execute('PRAGMA foreign_keys=ON')
        connection.execute('DELETE FROM Exercise WHERE id=?',('vid-forearm-plank',))
        connection.execute('UPDATE Exercise SET sourceId=?,normalizedName=? WHERE id=?',('forearm-plank','forearm plank','curated-plank'))
        assert connection.execute('SELECT canonicalId FROM Exercise WHERE id=?',('curated-plank',)).fetchone()==('high-plank',)
        before={row[0] for row in connection.execute('SELECT id FROM Exercise')}
        connection.execute("INSERT INTO Exercise(id,name,normalizedName,instructions,muscles,equipment,source,sourceId,sourceUrl,dataLicense,attribution) VALUES(?,?,?,?,?,?,?,?,?,?,?)",('upgrade-untouched','Untouched fixture','untouched fixture','[]','[]','[]','upgrade-fixture','unchanged','','',''))
    run(['npm','run','db:seed'])
    run(['npm','run','db:seed'])
    with sqlite3.connect(database) as connection:
        assert connection.execute('PRAGMA integrity_check').fetchone()==('ok',)
        assert not connection.execute('PRAGMA foreign_key_check').fetchall()
        assert connection.execute('SELECT canonicalId,sourceId,normalizedName FROM Exercise WHERE id=?',('curated-plank',)).fetchone()==('high-plank','high-plank','high plank')
        assert connection.execute('SELECT canonicalId,sourceId FROM Exercise WHERE id=?',('vid-forearm-plank',)).fetchone()==('forearm-plank','forearm-plank')
        assert before.issubset({row[0] for row in connection.execute('SELECT id FROM Exercise')})
        assert connection.execute('SELECT sourceId FROM Exercise WHERE id=?',('upgrade-untouched',)).fetchone()==('unchanged',)
    print(json.dumps({'legacyCatalogUpgrade':'PASS','repeatSeed':'PASS','stableExerciseIds':'PASS','unrelatedRecordPreserved':'PASS','databaseIntegrity':'PASS'}))
