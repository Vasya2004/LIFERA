import Foundation
import Supabase

enum SupabaseConfig {
    static let url: URL = {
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
