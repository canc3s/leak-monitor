from abc import ABC, abstractmethod
from typing import List, Dict, Any

class BaseMonitor(ABC):
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.running = False

    @abstractmethod
    async def start(self):
        """Start the monitoring process"""
        pass

    @abstractmethod
    async def stop(self):
        """Stop the monitoring process"""
        pass

    @abstractmethod
    async def process(self):
        """Main processing loop"""
        pass
