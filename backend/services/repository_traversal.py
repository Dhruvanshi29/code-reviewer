from typing import List, Dict, Any

from models import FileEntry
from services.groq_config import USE_MOCK
from services.static_graph import build_static_graph


class RepositoryTraversal:
    @staticmethod
    def traverse_repository(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Build a map of the repository's files, imports and dependencies.
        """
        if USE_MOCK:
            return {
                "repository_structure": {
                    "backend": {"type": "directory"},
                    "frontend": {"type": "directory"},
                },
                "folders": ["backend/services", "frontend/src/components"],
                "files": [f.name for f in files] if files else ["main.py", "App.tsx", "payment_service.py"],
                "imports": {
                    "payment_service.py": ["order_service.py", "auth_service.py"]
                },
                "dependencies": {
                    "payment_service.py": ["Stripe API", "PostgreSQL"]
                },
                "relationships": {
                    "App.tsx": ["api/reviewApi.ts", "components/ChatPanel.tsx"]
                }
            }
        
        # Read from the source, so it is exact and needs no AI call.
        return {"repository_structure": {}, **build_static_graph(files)}
