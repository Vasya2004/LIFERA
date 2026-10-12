import Foundation
import XCTest
@testable import Lifera

final class ModelsTests: XCTestCase {
    func testLifeAreaDecodesSupabaseColumnNames() throws {
        let json = """
        {
          "id": "00000000-0000-0000-0000-000000000001",
          "name": "Здоровье",
          "icon": "heart",
          "color": "#ef4444",
          "kind": "health",
          "sort_order": 2,
          "created_at": "2026-10-12T00:00:00Z"
        }
        """.data(using: .utf8)!
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601

        let area = try decoder.decode(LifeArea.self, from: json)

        XCTAssertEqual(area.name, "Здоровье")
        XCTAssertEqual(area.sortOrder, 2)
    }

    func testNewItemEncodesDatabaseForeignKey() throws {
        let id = UUID(uuidString: "00000000-0000-0000-0000-000000000002")!
        let data = try JSONEncoder().encode(NewItem(title: "Сон", lifeAreaId: id))
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])

        XCTAssertEqual(object["life_area_id"] as? String, id.uuidString.uppercased())
    }
}
