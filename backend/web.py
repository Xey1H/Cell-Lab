"""Single-process deployment with the built desktop UI."""
from fastapi.staticfiles import StaticFiles
from .main import app, ROOT

app.mount('/', StaticFiles(directory=ROOT / 'frontend/dist', html=True), name='web')

if __name__ == '__main__':
    from threading import Timer
    import socket
    with socket.socket() as sock:
        try:
            sock.bind(('127.0.0.1',8011))
        except OSError:
            raise SystemExit('Port 8011 is in use. Close the running server or run uvicorn backend.web:app --port 8012.')
    from .joint import integrity
    for filename,state in integrity.items():
        print('SHA-256',filename,state)
    import webbrowser
    import uvicorn

    class DesktopServer(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets)
            if self.started:
                Timer(.2, webbrowser.open, args=['http://127.0.0.1:8011/']).start()

    print('CellCycleLab: http://127.0.0.1:8011/  (Ctrl+C to stop)')
    DesktopServer(uvicorn.Config(app, host='127.0.0.1', port=8011)).run()
