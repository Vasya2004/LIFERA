import Foundation
import Supabase

enum SupabaseConfig {
    static let url: URL = {
#if targetEnvironment(simulator)
        if let override = ProcessInfo.processInfo.environment["LIFERA_SUPABASE_URL_OVERRIDE"],
           let url = URL(string: override),
           !override.isEmpty {
            return url
        }
#endif
        guard
            let value = Bundle.main.object(forInfoDictionaryKey: "SupabaseURL") as? String,
            let url = URL(string: value)
        else { fatalError("SupabaseURL не задан в конфигурации приложения") }
        return url
    }()

    // Anon key публичный; безопасность пользовательских данных обеспечивает RLS.
    static let anonKey: String = {
        guard let value = Bundle.main.object(forInfoDictionaryKey: "SupabaseAnonKey") as? String,
              !value.isEmpty
        else { fatalError("SupabaseAnonKey не задан в конфигурации приложения") }
        return value
    }()
}

let supabase = SupabaseClient(
    supabaseURL: SupabaseConfig.url,
    supabaseKey: SupabaseConfig.anonKey
)
