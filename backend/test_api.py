from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def run_tests():
    print("Testing GET /")
    response = client.get("/")
    print("Status Code:", response.status_code)
    print("Response:", response.json())
    
    print("\nTesting POST /review with mock data")
    response = client.post("/review", json={
        "code": "def hello():\n    print('world')",
        "language": "python",
        "custom_instructions": ""
    })
    print("Status Code:", response.status_code)
    if response.status_code == 200:
        print("Response:", response.json())
    else:
        print("Response:", response.text)

if __name__ == "__main__":
    run_tests()
