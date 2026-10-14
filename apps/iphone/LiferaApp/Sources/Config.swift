import Foundation

enum Config {
    /// Адрес сайта: по сборке задаётся в project.yml (Debug — локальный сервер, Release — lifera.app).
    static var baseURL: URL {
        let raw = Bundle.main.object(forInfoDictionaryKey: "LiferaURL") as? String ?? "https://lifera.app"
        return URL(string: raw) ?? URL(string: "https://lifera.app")!
    }

    /// Первая страница после запуска.
    static var startURL: URL { baseURL.appendingPathComponent("dashboard") }
}
