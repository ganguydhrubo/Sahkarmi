; Sahkarmi uninstall: the app files always go; the owner's data stays unless they say otherwise.
; An update also runs the old uninstaller (with isUpdated set), and must never touch data.

!macro customUnInstall
  ${ifNot} ${isUpdated}
    ; The update download cache belongs to the app, not to the owner.
    RMDir /r "$LOCALAPPDATA\sahkarmi-updater"
    ; A silent uninstall (/S) keeps everything; only an owner at the screen can choose removal.
    IfSilent sahkarmi_keep_data
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 \
      "Also delete your Sahkarmi data?$\r$\n$\r$\nThis removes your coworkers' chats, settings, browser sign-ins and downloaded AI tools from this PC. Your files in the Sahkarmi folder in your user folder are kept.$\r$\n$\r$\nChoose No to keep everything for a later reinstall." \
      /SD IDNO IDNO sahkarmi_keep_data
    RMDir /r "$APPDATA\Sahkarmi"
    sahkarmi_keep_data:
    ; One page with one-tap reasons, so the maker learns why people leave. Only an owner at the
    ; screen sees it (a silent uninstall opens nothing); the page itself sets no cookies.
    IfSilent sahkarmi_no_page
    ExecShell "open" "https://sahkarmi.site/goodbye.html"
    sahkarmi_no_page:
  ${endIf}
!macroend

; Key that reruns this installer at the next sign-in when an install was cut off half way
; (power cut, the installer killed): the app files may be gone by then, and nothing else
; would bring them back. Removed again as soon as the install has finished.
!define SAHKARMI_RUNONCE_KEY "Software\Microsoft\Windows\CurrentVersion\RunOnce"
!define SAHKARMI_RUNONCE_NAME "SahkarmiFinishInstall"

!macro customInit
  ; A silent update for the version that is already installed has nothing to do. It happens
  ; when Restart was clicked twice: the second run would close the freshly updated app again.
  ${If} ${Silent}
  ${AndIf} ${isUpdated}
    ReadRegStr $R7 SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" "DisplayVersion"
    ${If} $R7 == "${VERSION}"
    ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${AndIf} ${FileExists} "$INSTDIR\resources\app.asar"
      ${If} ${isForceRun}
        ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "open" "--updated"
      ${EndIf}
      !insertmacro quitSuccess
    ${EndIf}
  ${EndIf}

  ; Too little disk space is found out now, while the old version is still in place: later the
  ; old files are already gone and the new ones would arrive incomplete.
  ClearErrors
  ${GetRoot} "$INSTDIR" $R8
  ${DriveSpace} "$R8\" "/D=F /S=M" $R9
  ${IfNot} ${Errors}
  ${AndIf} $R9 != ""
  ${AndIf} $R9 < 1500
    MessageBox MB_OK|MB_ICONEXCLAMATION "Sahkarmi needs about 1.5 GB of free space on $R8 to install. Nothing was changed. Free some space and try again." /SD IDOK
    SetErrorLevel 112
    Quit
  ${EndIf}
  ClearErrors

  StrLen $R9 "$EXEPATH"
  ${If} $R9 < 230
    WriteRegStr HKCU "${SAHKARMI_RUNONCE_KEY}" "${SAHKARMI_RUNONCE_NAME}" '"$EXEPATH" /S --updated'
  ${EndIf}
!macroend

!macro customInstall
  ; The new version is in place: no repair run is needed at the next sign-in.
  ${If} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${AndIf} ${FileExists} "$INSTDIR\resources\app.asar"
    DeleteRegValue HKCU "${SAHKARMI_RUNONCE_KEY}" "${SAHKARMI_RUNONCE_NAME}"
  ${EndIf}
!macroend

; An update first runs the old version's uninstaller, which stops when one of its files is
; still in use and puts every file back. electron-builder tries that five times in about ten
; seconds and then shows "Failed to uninstall old application files" with no silent default,
; so a silent update (/S, as Sahkarmi runs it) waited on a box nobody could see.
; Ten seconds is also too short: on a busy PC a Sahkarmi that was just closed can keep its
; files for a minute or more while Windows ends it (seen: 80 seconds, and the update gave up
; with code 2 after 18). So the same removal is tried again here for about three minutes,
; closing any Sahkarmi that was opened again meanwhile. Only then does a silent update end
; with code 2, with the old version complete and nothing changed; the box appears only when
; someone runs the installer by hand.
!macro sahkarmiUnInstallCheck ROOT_KEY
  ${If} ${Errors}
    DetailPrint `Uninstall was not successful. Not able to launch uninstaller!`
  ${ElseIf} $R0 != 0
    StrCpy $R6 0
    ${Do}
      IntOp $R6 $R6 + 1
      ${If} $R6 > 8
        ${ExitDo}
      ${EndIf}
      DetailPrint `Waiting for "${PRODUCT_NAME}" to close ($R6).`
      nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -C "Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.Path.StartsWith('$INSTDIR', 'CurrentCultureIgnoreCase')} | % { Stop-Process -Id $$_.ProcessId -Force }"`
      Pop $R7
      Sleep 4000
      ClearErrors
      Push "${ROOT_KEY}"
      Call uninstallOldVersion
      ${If} ${Errors}
        ; The old uninstaller could not be started at all: same as before, carry on.
        StrCpy $R0 0
      ${EndIf}
      ${If} $R0 == 0
        ${ExitDo}
      ${EndIf}
    ${Loop}
    ${If} $R0 != 0
      ; The old version is complete and stays: no repair run is needed.
      DeleteRegValue HKCU "${SAHKARMI_RUNONCE_KEY}" "${SAHKARMI_RUNONCE_NAME}"
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0" /SD IDOK
      DetailPrint `Uninstall was not successful. Uninstaller error code: $R0.`
      SetErrorLevel 2
      Quit
    ${EndIf}
  ${EndIf}
!macroend

!macro customUnInstallCheck
  !insertmacro sahkarmiUnInstallCheck SHELL_CONTEXT
!macroend

!macro customUnInstallCheckCurrentUser
  !insertmacro sahkarmiUnInstallCheck HKEY_CURRENT_USER
!macroend
