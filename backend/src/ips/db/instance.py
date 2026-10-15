from ips.core.config import get_settings
from ips.db.database import Database

settings = get_settings()
db = Database(settings.database_url)
