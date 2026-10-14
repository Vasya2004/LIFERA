import SwiftUI

extension View {
    @ViewBuilder
    func emailInputBehavior() -> some View {
#if os(iOS)
        self
            .textInputAutocapitalization(.never)
            .keyboardType(.emailAddress)
#else
        self
#endif
    }
}
