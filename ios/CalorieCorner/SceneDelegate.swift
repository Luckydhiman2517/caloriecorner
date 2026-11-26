import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import UIKit

class SceneDelegate: RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    dependencyProvider = RCTAppDependencyProvider()
    reactNativeFactory = RCTReactNativeFactory(delegate: self)
    window = UIWindow(windowScene: windowScene)
    
    #if DEBUG
    let devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
    reactNativeFactory?.devMenuConfiguration = devMenuConfiguration
    #endif
    
    reactNativeFactory?.startReactNative(
      withModuleName: "CalorieCorner",
      in: window,
      connectionOptions: connectionOptions
    )

   
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    // Firebase phone sign-in: when silent push can't verify the app (simulator,
    // background refresh off) Firebase shows a reCAPTCHA page that returns here
    // via the app-1-946456878280-ios-… URL scheme. With scenes, iOS delivers
    // that URL to the scene, not the AppDelegate, so Firebase must be handed it
    // or the sign-in never completes. Everything else goes to React Native.
    let others = URLContexts.filter { !firebaseAuthCanHandle($0.url) }
    if !others.isEmpty {
      RCTLinkingManager.scene(scene, openURLContexts: others)
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}

/// `Auth.auth().canHandle(url)`, called through the Objective-C runtime.
/// FirebaseAuth is linked into React Native Firebase's framework (Swift Package
/// Manager); linking it into the app target too would load two copies of the
/// SDK. Returns false if FirebaseAuth isn't loaded.
private func firebaseAuthCanHandle(_ url: URL) -> Bool {
  guard let authClass: AnyClass = NSClassFromString("FIRAuth") else {
    return false
  }
  let authSelector = NSSelectorFromString("auth")
  guard let authMethod = class_getClassMethod(authClass, authSelector) else {
    return false
  }
  typealias AuthFn = @convention(c) (AnyClass, Selector) -> Unmanaged<AnyObject>?
  let authFn = unsafeBitCast(method_getImplementation(authMethod), to: AuthFn.self)
  guard let auth = authFn(authClass, authSelector)?.takeUnretainedValue() else {
    return false
  }
  let handleSelector = NSSelectorFromString("canHandleURL:")
  guard
    let instanceClass = object_getClass(auth),
    let handleMethod = class_getInstanceMethod(instanceClass, handleSelector)
  else {
    return false
  }
  typealias HandleFn = @convention(c) (AnyObject, Selector, NSURL) -> ObjCBool
  let handleFn = unsafeBitCast(method_getImplementation(handleMethod), to: HandleFn.self)
  return handleFn(auth, handleSelector, url as NSURL).boolValue
}
