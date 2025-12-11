from sqlalchemy import Column, String, Boolean
from app.db.base_class import Base

class MonitorStatusModel(Base):
    __tablename__ = "monitor_status"

    monitor_name = Column(String(50), primary_key=True, index=True, default="")
    is_running = Column(Boolean, default=False, nullable=False)
