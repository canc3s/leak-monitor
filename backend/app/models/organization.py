from sqlalchemy import Column, Integer, String, Text
from app.db.base_class import Base

class OrganizationModel(Base):
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, nullable=False, default="")
    pattern = Column(Text, nullable=False, default="") # Regex pattern to match
    description = Column(Text, nullable=False, default="")
