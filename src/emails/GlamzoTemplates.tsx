
import * as React from 'react';
import { Html, Head, Preview, Body, Container, Section, Text, Button, Img, Heading, Hr } from '@react-email/components';

const PRIMARY_COLOR = '#6d28d9'; // Purple-700
const LOGO_URL = 'https://glamzo.pt/logo.png';

const mainStyles = { backgroundColor: '#f9fafb', fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' };
const containerStyles = { backgroundColor: '#ffffff', margin: '40px auto', padding: '40px', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', maxWidth: '600px' };
const logoStyles = { margin: '0 auto 24px', display: 'block', height: '40px' };
const headingStyles = { color: '#111827', fontSize: '24px', fontWeight: '600' as any, textAlign: 'center' as const, marginBottom: '24px' };
const textStyles = { color: '#374151', fontSize: '16px', lineHeight: '24px', marginBottom: '16px' };
const buttonStyles = { backgroundColor: PRIMARY_COLOR, color: '#ffffff', padding: '12px 24px', borderRadius: '6px', textDecoration: 'none', textAlign: 'center' as const, display: 'block', fontWeight: '500' as any, margin: '32px auto', width: 'fit-content' };
const hrStyles = { borderColor: '#e5e7eb', margin: '32px 0' };
const footerStyles = { color: '#9ca3af', fontSize: '14px', textAlign: 'center' as const };

const translations: any = {
  pt: {
    bookingConfirmed: "A tua marcação está confirmada!",
    bookingConfirmedTitle: "Marcação Confirmada ✅",
    bookingConfirmedBodyPre: "A tua reserva no salão",
    bookingConfirmedBodyPost: "foi confirmada com sucesso.",
    professional: "Profissional",
    service: "Serviço",
    date: "Data",
    time: "Hora",
    atConnector: "às",
    value: "Valor",
    reference: "Referência",
    bookingFooter: "Podes consultar os detalhes e gerir a tua marcação na app.",
    team: "A equipa Glamzo",
    bookingCancelled: "A tua marcação foi cancelada",
    bookingCancelledTitle: "Marcação Cancelada ❌",
    bookingCancelledBodyPre: "Informamos que a tua reserva no salão",
    bookingCancelledBodyPost: "foi cancelada.",
    reason: "Motivo",
    cancelledFooter: "Se tiveres dúvidas, entra em contacto com o salão ou agenda um novo horário.",
    newBooking: "Nova marcação na Glamzo",
    newBookingTitle: "Nova Reserva Recebida! 🎉",
    newBookingBodyPre: "O cliente",
    newBookingBodyPost: "acabou de efetuar uma marcação.",
    estimatedValue: "Valor Estimado",
    newBookingFooter: "Consulta a tua agenda na plataforma para mais detalhes.",
    subActiveTitle: "Subscrição Ativa 🚀",
    subActiveBodyPre: "A sua subscrição ao",
    subActiveBodyPost: "foi ativada com sucesso!",
    planLabel: "Plano",
    todayLabel: "Hoje",
    activation: "Ativação",
    nextBilling: "Próxima Cobrança",
    subActiveFooter: "Já tens acesso imediato a todas as funcionalidades avançadas de gestão e marketing.",
    openDashboard: "Abrir Dashboard PRO",
    invoiceAvailable: "Acesso à sua Fatura",
    invoiceBody: "O pagamento da sua subscrição foi processado com sucesso. A fatura já se encontra disponível.",
    invoiceNo: "Nº Fatura",
    amountPaid: "Valor Pago",
    downloadInvoice: "Download da Fatura",
    paymentFailed: "Método de Pagamento Recusado ⚠️",
    paymentFailedBodyPre: "Não conseguimos processar a renovação da sua subscrição",
    paymentFailedBodyPost: ".",
    paymentUpdateBefore: "Por favor, atualize os seus dados de pagamento antes de",
    paymentUpdateAfter: "para evitar a suspensão.",
    updatePayment: "Atualizar Pagamento",
    staffPreview: "As tuas credenciais de acesso",
    welcomeStaff: "Bem-vindo à equipa do ",
    staffBody: "A tua conta foi criada com sucesso. Podes aceder ao teu painel de funcionário no Glamzo usando as seguintes credenciais:",
    email: "Email",
    password: "Password",
    ignoreEmail: "Se não esperavas este email, podes ignorar.",
    anyone: "Qualquer um",
    accessDashboard: "Aceder ao Painel",
    verificationCode: "O teu código de verificação",
    welcome: "Bem-vindo(a),",
    thanksForRegistering: "Obrigado por te registares na Glamzo. Para garantirmos a segurança da tua conta e poderes continuar com o registo, introduz o seguinte código de verificação:",
    validCode: "Este código é válido apenas para o processo de registo atual.",
    confirmEmailPreview: "Confirma o teu email na Glamzo",
    confirmEmailBody: "Obrigado por te registares na Glamzo. Para garantirmos a segurança da tua conta e desbloquear todas as funcionalidades, precisamos que confirmes o teu endereço de email.",
    confirmEmailBtn: "Confirmar Email",
    confirmEmailNote: "Nota: Contas não verificadas não podem realizar marcações. Este link tem uma validade limitada.",
    passResetPreview: "Recuperação de Password",
    hello: "Olá",
    passResetBody: "Recebemos um pedido para repor a password da tua conta Glamzo. Se foste tu, clica no botão abaixo para criar uma nova password:",
    passResetBtn: "Repor Password",
    passResetNote: "Se não fizeste este pedido, podes ignorar este email com segurança. O link expira em 24 horas."
  },
  en: {
    bookingConfirmed: "Your booking is confirmed!",
    bookingConfirmedTitle: "Booking Confirmed ✅",
    bookingConfirmedBodyPre: "Your booking at",
    bookingConfirmedBodyPost: "has been successfully confirmed.",
    professional: "Professional",
    service: "Service",
    date: "Date",
    time: "Time",
    atConnector: "at",
    value: "Price",
    reference: "Reference",
    bookingFooter: "You can view the details and manage your booking in the app.",
    team: "The Glamzo Team",
    bookingCancelled: "Your booking was cancelled",
    bookingCancelledTitle: "Booking Cancelled ❌",
    bookingCancelledBodyPre: "We would like to inform you that your booking at",
    bookingCancelledBodyPost: "has been cancelled.",
    reason: "Reason",
    cancelledFooter: "If you have any questions, contact the salon or book a new time.",
    newBooking: "New booking on Glamzo",
    newBookingTitle: "New Booking Received! 🎉",
    newBookingBodyPre: "Customer",
    newBookingBodyPost: "just made a booking.",
    estimatedValue: "Estimated Price",
    newBookingFooter: "Check your calendar on the platform for more details.",
    subActiveTitle: "Subscription Active 🚀",
    subActiveBodyPre: "Your subscription to",
    subActiveBodyPost: "has been successfully activated!",
    planLabel: "Plan",
    todayLabel: "Today",
    activation: "Activation",
    nextBilling: "Next Billing",
    subActiveFooter: "You now have immediate access to all advanced management and marketing features.",
    openDashboard: "Open PRO Dashboard",
    invoiceAvailable: "Access your Invoice",
    invoiceBody: "Your subscription payment was processed successfully. The invoice is now available.",
    invoiceNo: "Invoice No.",
    amountPaid: "Amount Paid",
    downloadInvoice: "Download Invoice",
    paymentFailed: "Payment Method Declined ⚠️",
    paymentFailedBodyPre: "We were unable to process the renewal of your",
    paymentFailedBodyPost: "subscription.",
    paymentUpdateBefore: "Please update your payment details before",
    paymentUpdateAfter: "to avoid suspension.",
    updatePayment: "Update Payment",
    staffPreview: "Your login credentials",
    welcomeStaff: "Welcome to the team at ",
    staffBody: "Your account has been successfully created. You can access your staff dashboard on Glamzo using the following credentials:",
    email: "Email",
    password: "Password",
    ignoreEmail: "If you didn't expect this email, you can ignore it.",
    anyone: "Anyone",
    accessDashboard: "Access Dashboard",
    verificationCode: "Your verification code",
    welcome: "Welcome,",
    thanksForRegistering: "Thank you for registering with Glamzo. To ensure the security of your account and continue with registration, please enter the following verification code:",
    validCode: "This code is only valid for the current registration process.",
    confirmEmailPreview: "Confirm your email on Glamzo",
    confirmEmailBody: "Thank you for registering with Glamzo. To ensure the security of your account and unlock all features, we need you to confirm your email address.",
    confirmEmailBtn: "Confirm Email",
    confirmEmailNote: "Note: Unverified accounts cannot make bookings. This link has a limited validity.",
    passResetPreview: "Password Recovery",
    hello: "Hello",
    passResetBody: "We received a request to reset the password for your Glamzo account. If this was you, click the button below to create a new password:",
    passResetBtn: "Reset Password",
    passResetNote: "If you didn't make this request, you can safely ignore this email. The link expires in 24 hours."
  },
  es: {
    bookingConfirmed: "¡Tu reserva está confirmada!",
    bookingConfirmedTitle: "Reserva Confirmada ✅",
    bookingConfirmedBodyPre: "Tu reserva en el salón",
    bookingConfirmedBodyPost: "ha sido confirmada con éxito.",
    professional: "Profesional",
    service: "Servicio",
    date: "Fecha",
    time: "Hora",
    atConnector: "a las",
    value: "Valor",
    reference: "Referencia",
    bookingFooter: "Puedes consultar los detalles y gestionar tu reserva en la app.",
    team: "El equipo de Glamzo",
    bookingCancelled: "Tu reserva fue cancelada",
    bookingCancelledTitle: "Reserva Cancelada ❌",
    bookingCancelledBodyPre: "Te informamos que tu reserva en el salón",
    bookingCancelledBodyPost: "ha sido cancelada.",
    reason: "Motivo",
    cancelledFooter: "Si tienes alguna duda, contacta al salón o programa un nuevo horario.",
    newBooking: "Nueva reserva en Glamzo",
    newBookingTitle: "¡Nueva Reserva Recibida! 🎉",
    newBookingBodyPre: "El cliente",
    newBookingBodyPost: "acaba de hacer una reserva.",
    estimatedValue: "Valor Estimado",
    newBookingFooter: "Consulta tu agenda en la plataforma para más detalles.",
    subActiveTitle: "Suscripción Activa 🚀",
    subActiveBodyPre: "¡Tu suscripción a",
    subActiveBodyPost: "ha sido activada con éxito!",
    planLabel: "Plan",
    todayLabel: "Hoy",
    activation: "Activación",
    nextBilling: "Próximo Cobro",
    subActiveFooter: "Ya tienes acceso inmediato a todas las funciones avanzadas de gestión y marketing.",
    openDashboard: "Abrir Dashboard PRO",
    invoiceAvailable: "Acceso a tu Factura",
    invoiceBody: "El pago de tu suscripción se ha procesado con éxito. La factura ya está disponible.",
    invoiceNo: "Nº Factura",
    amountPaid: "Valor Pagado",
    downloadInvoice: "Descargar Factura",
    paymentFailed: "Método de Pago Rechazado ⚠️",
    paymentFailedBodyPre: "No pudimos procesar la renovación de tu suscripción",
    paymentFailedBodyPost: ".",
    paymentUpdateBefore: "Por favor, actualice sus datos de pago antes de",
    paymentUpdateAfter: "para evitar la suspensión.",
    updatePayment: "Actualizar Pago",
    staffPreview: "Tus credenciales de acceso",
    welcomeStaff: "¡Bienvenido al equipo de ",
    staffBody: "Tu cuenta fue creada con éxito. Puedes acceder a tu panel de empleado en Glamzo usando las siguientes credenciales:",
    email: "Email",
    password: "Password",
    ignoreEmail: "Si no esperabas este email, puedes ignorarlo.",
    anyone: "Cualquiera",
    accessDashboard: "Acceder al Panel",
    verificationCode: "Tu código de verificación",
    welcome: "Bienvenido(a),",
    thanksForRegistering: "Gracias por registrarte en Glamzo. Para garantizar la seguridad de tu cuenta y continuar con el registro, ingresa el siguiente código de verificación:",
    validCode: "Este código solo es válido para el proceso de registro actual.",
    confirmEmailPreview: "Confirma tu email en Glamzo",
    confirmEmailBody: "Gracias por registrarte en Glamzo. Para garantizar la seguridad de tu cuenta y desbloquear todas las funciones, necesitamos que confirmes tu dirección de correo electrónico.",
    confirmEmailBtn: "Confirmar Email",
    confirmEmailNote: "Nota: Las cuentas no verificadas no pueden hacer reservas. Este enlace tiene una validez limitada.",
    passResetPreview: "Recuperación de Contraseña",
    hello: "Hola",
    passResetBody: "Recibimos una solicitud para restablecer la contraseña de tu cuenta de Glamzo. Si fuiste tú, haz clic en el botón de abajo para crear una nueva contraseña:",
    passResetBtn: "Restablecer Contraseña",
    passResetNote: "Si no hiciste esta solicitud, puedes ignorar este correo de forma segura. El enlace expira en 24 horas."
  },
  fr: {
    bookingConfirmed: "Votre réservation est confirmée !",
    bookingConfirmedTitle: "Réservation Confirmée ✅",
    bookingConfirmedBodyPre: "Votre réservation au salon",
    bookingConfirmedBodyPost: "a été confirmée avec succès.",
    professional: "Professionnel",
    service: "Service",
    date: "Date",
    time: "Heure",
    atConnector: "à",
    value: "Prix",
    reference: "Référence",
    bookingFooter: "Vous pouvez consulter les détails et gérer votre réservation dans l'application.",
    team: "L'équipe Glamzo",
    bookingCancelled: "Votre réservation a été annulée",
    bookingCancelledTitle: "Réservation Annulée ❌",
    bookingCancelledBodyPre: "Nous vous informons que votre réservation au salon",
    bookingCancelledBodyPost: "a été annulée.",
    reason: "Motif",
    cancelledFooter: "Si vous avez des questions, contactez le salon ou programmez un nouvel horaire.",
    newBooking: "Nouvelle réservation sur Glamzo",
    newBookingTitle: "Nouvelle Réservation Reçue ! 🎉",
    newBookingBodyPre: "Le client",
    newBookingBodyPost: "vient de faire une réservation.",
    estimatedValue: "Prix Estimé",
    newBookingFooter: "Consultez votre agenda sur la plateforme pour plus de détails.",
    subActiveTitle: "Abonnement Actif 🚀",
    subActiveBodyPre: "Votre abonnement à",
    subActiveBodyPost: "a été activé avec succès !",
    planLabel: "Forfait",
    todayLabel: "Aujourd'hui",
    activation: "Activation",
    nextBilling: "Prochaine Facturation",
    subActiveFooter: "Vous avez désormais un accès immédiat à toutes les fonctionnalités avancées de gestion et de marketing.",
    openDashboard: "Ouvrir le Tableau de Bord PRO",
    invoiceAvailable: "Accès à votre Facture",
    invoiceBody: "Le paiement de votre abonnement a été traité avec succès. La facture est désormais disponible.",
    invoiceNo: "Nº Facture",
    amountPaid: "Montant Payé",
    downloadInvoice: "Télécharger la Facture",
    paymentFailed: "Moyen de Paiement Refusé ⚠️",
    paymentFailedBodyPre: "Nous n'avons pas pu traiter le renouvellement de votre abonnement",
    paymentFailedBodyPost: ".",
    paymentUpdateBefore: "Veuillez mettre à jour vos coordonnées de paiement avant le",
    paymentUpdateAfter: "pour éviter la suspension.",
    updatePayment: "Mettre à jour le Paiement",
    staffPreview: "Vos identifiants de connexion",
    welcomeStaff: "Bienvenue dans l'équipe de ",
    staffBody: "Votre compte a été créé avec succès. Vous pouvez accéder à votre tableau de bord d'employé sur Glamzo avec les identifiants suivants :",
    email: "Email",
    password: "Mot de passe",
    ignoreEmail: "Si vous n'attendiez pas cet e-mail, vous pouvez l'ignorer.",
    anyone: "N'importe qui",
    accessDashboard: "Accéder au Tableau de Bord",
    verificationCode: "Votre code de vérification",
    welcome: "Bienvenue,",
    thanksForRegistering: "Merci de vous être inscrit sur Glamzo. Pour garantir la sécurité de votre compte et poursuivre l'inscription, veuillez entrer le code de vérification suivant :",
    validCode: "Ce code n'est valable que pour le processus d'inscription actuel.",
    confirmEmailPreview: "Confirmez votre e-mail sur Glamzo",
    confirmEmailBody: "Merci de vous être inscrit sur Glamzo. Pour garantir la sécurité de votre compte et débloquer toutes les fonctionnalités, nous avons besoin que vous confirmiez votre adresse e-mail.",
    confirmEmailBtn: "Confirmer l'e-mail",
    confirmEmailNote: "Remarque : Les comptes non vérifiés ne peuvent pas effectuer de réservations. Ce lien a une validité limitée.",
    passResetPreview: "Récupération de mot de passe",
    hello: "Bonjour",
    passResetBody: "Nous avons reçu une demande de réinitialisation du mot de passe de votre compte Glamzo. Si c'est vous, cliquez sur le bouton ci-dessous pour créer un nouveau mot de passe :",
    passResetBtn: "Réinitialiser le mot de passe",
    passResetNote: "Si vous n'avez pas fait cette demande, vous pouvez ignorer cet e-mail en toute sécurité. Le lien expire dans 24 heures."
  },
  de: {
    bookingConfirmed: "Ihr Termin ist bestätigt!",
    bookingConfirmedTitle: "Termin Bestätigt ✅",
    bookingConfirmedBodyPre: "Ihre Buchung bei",
    bookingConfirmedBodyPost: "wurde erfolgreich bestätigt.",
    professional: "Mitarbeiter",
    service: "Service",
    date: "Datum",
    time: "Uhrzeit",
    atConnector: "um",
    value: "Preis",
    reference: "Referenz",
    bookingFooter: "Sie können alle Details in der App ansehen und Ihren Termin verwalten.",
    team: "Das Glamzo-Team",
    bookingCancelled: "Ihr Termin wurde storniert",
    bookingCancelledTitle: "Termin Storniert ❌",
    bookingCancelledBodyPre: "Wir möchten Sie informieren, dass Ihr Termin bei",
    bookingCancelledBodyPost: "storniert wurde.",
    reason: "Grund",
    cancelledFooter: "Bei Fragen wenden Sie sich bitte an den Salon oder buchen Sie einen neuen Termin.",
    newBooking: "Neue Buchung auf Glamzo",
    newBookingTitle: "Neue Buchung Erhalten! 🎉",
    newBookingBodyPre: "Der Kunde",
    newBookingBodyPost: "hat soeben einen Termin gebucht.",
    estimatedValue: "Geschätzter Betrag",
    newBookingFooter: "Prüfen Sie Ihren Kalender auf der Plattform für weitere Details.",
    subActiveTitle: "Abonnement Aktiv 🚀",
    subActiveBodyPre: "Ihr Abonnement für",
    subActiveBodyPost: "wurde erfolgreich aktiviert!",
    planLabel: "Plan",
    todayLabel: "Heute",
    activation: "Aktivierung",
    nextBilling: "Nächste Abrechnung",
    subActiveFooter: "Sie haben ab sofort Zugriff auf alle erweiterten Verwaltungs- und Marketingfunktionen.",
    openDashboard: "PRO Dashboard öffnen",
    invoiceAvailable: "Zugriff auf Ihre Rechnung",
    invoiceBody: "Ihre Abonnementzahlung wurde erfolgreich verarbeitet. Die Rechnung ist ab sofort verfügbar.",
    invoiceNo: "Rechnungsnr.",
    amountPaid: "Gezahlter Betrag",
    downloadInvoice: "Rechnung herunterladen",
    paymentFailed: "Zahlungsmethode Abgelehnt ⚠️",
    paymentFailedBodyPre: "Wir konnten die Verlängerung Ihres Abonnements",
    paymentFailedBodyPost: "nicht verarbeiten.",
    paymentUpdateBefore: "Bitte aktualisieren Sie Ihre Zahlungsdaten vor dem",
    paymentUpdateAfter: ", um eine Aussetzung zu vermeiden.",
    updatePayment: "Zahlung aktualisieren",
    staffPreview: "Ihre Zugangsdaten",
    welcomeStaff: "Willkommen im Team von ",
    staffBody: "Ihr Konto wurde erfolgreich erstellt. Sie können sich mit den folgenden Zugangsdaten in Ihrem Mitarbeiter-Dashboard auf Glamzo anmelden:",
    email: "E-Mail",
    password: "Passwort",
    ignoreEmail: "Wenn Sie diese E-Mail nicht erwartet haben, können Sie sie ignorieren.",
    anyone: "Beliebig",
    accessDashboard: "Zum Dashboard",
    verificationCode: "Ihr Bestätigungscode",
    welcome: "Willkommen,",
    thanksForRegistering: "Vielen Dank für Ihre Registrierung bei Glamzo. Um die Sicherheit Ihres Kontos zu gewährleisten und fortzufahren, geben Sie bitte folgenden Bestätigungscode ein:",
    validCode: "Dieser Code gilt nur für den aktuellen Registrierungsvorgang.",
    confirmEmailPreview: "E-Mail bei Glamzo bestätigen",
    confirmEmailBody: "Vielen Dank für Ihre Registrierung bei Glamzo. Bitte bestätigen Sie Ihre E-Mail-Adresse, um Ihr Konto zu sichern und alle Funktionen freizuschalten.",
    confirmEmailBtn: "E-Mail bestätigen",
    confirmEmailNote: "Hinweis: Nicht verifizierte Konten können keine Buchungen vornehmen. Dieser Link ist zeitlich begrenzt gültig.",
    passResetPreview: "Passwort zurücksetzen",
    hello: "Hallo",
    passResetBody: "Wir haben eine Anfrage zum Zurücksetzen Ihres Glamzo-Passworts erhalten. Klicken Sie auf den Button unten, um ein neues Passwort zu erstellen:",
    passResetBtn: "Passwort zurücksetzen",
    passResetNote: "Wenn Sie diese Anfrage nicht gestellt haben, können Sie diese E-Mail sicher ignorieren. Der Link läuft in 24 Stunden ab."
  },
  nl: {
    bookingConfirmed: "Je afspraak is bevestigd!",
    bookingConfirmedTitle: "Afspraak Bevestigd ✅",
    bookingConfirmedBodyPre: "Je boeking bij",
    bookingConfirmedBodyPost: "is succesvol bevestigd.",
    professional: "Medewerker",
    service: "Behandeling",
    date: "Datum",
    time: "Tijd",
    atConnector: "om",
    value: "Prijs",
    reference: "Referentie",
    bookingFooter: "Je kunt de details bekijken en je afspraak beheren in de app.",
    team: "Het Glamzo-team",
    bookingCancelled: "Je afspraak is geannuleerd",
    bookingCancelledTitle: "Afspraak Geannuleerd ❌",
    bookingCancelledBodyPre: "Wij informeren je dat je afspraak bij",
    bookingCancelledBodyPost: "is geannuleerd.",
    reason: "Reden",
    cancelledFooter: "Neem bij vragen contact op met de salon of boek een nieuw tijdstip.",
    newBooking: "Nieuwe boeking op Glamzo",
    newBookingTitle: "Nieuwe Boeking Ontvangen! 🎉",
    newBookingBodyPre: "Klant",
    newBookingBodyPost: "heeft zojuist een afspraak geboekt.",
    estimatedValue: "Geschatte Prijs",
    newBookingFooter: "Bekijk je agenda op het platform voor meer details.",
    subActiveTitle: "Abonnement Actief 🚀",
    subActiveBodyPre: "Je abonnement op",
    subActiveBodyPost: "is succesvol geactiveerd!",
    planLabel: "Abonnement",
    todayLabel: "Vandaag",
    activation: "Activatie",
    nextBilling: "Volgende Factuur",
    subActiveFooter: "Je hebt nu direct toegang tot alle geavanceerde beheer- en marketingfuncties.",
    openDashboard: "PRO Dashboard openen",
    invoiceAvailable: "Bekijk je Factuur",
    invoiceBody: "De betaling van je abonnement is succesvol verwerkt. De factuur is nu beschikbaar.",
    invoiceNo: "Factuurnr.",
    amountPaid: "Betaald Bedrag",
    downloadInvoice: "Factuur downloaden",
    paymentFailed: "Betaalmethode Geweigerd ⚠️",
    paymentFailedBodyPre: "We konden de verlenging van je abonnement",
    paymentFailedBodyPost: "niet verwerken.",
    paymentUpdateBefore: "Werk je betaalgegevens bij vóór",
    paymentUpdateAfter: "om opschorting te voorkomen.",
    updatePayment: "Betaling bijwerken",
    staffPreview: "Je inloggegevens",
    welcomeStaff: "Welkom in het team van ",
    staffBody: "Je account is succesvol aangemaakt. Je kunt inloggen op je medewerkersdashboard via Glamzo met de volgende gegevens:",
    email: "E-mail",
    password: "Wachtwoord",
    ignoreEmail: "Als je deze e-mail niet verwachtte, kun je deze negeren.",
    anyone: "Iedereen",
    accessDashboard: "Naar Dashboard",
    verificationCode: "Je verificatiecode",
    welcome: "Welkom,",
    thanksForRegistering: "Bedankt voor je registratie bij Glamzo. Voer de volgende verificatiecode in om je account te beveiligen en door te gaan:",
    validCode: "Deze code is alleen geldig voor het huidige registratieproces.",
    confirmEmailPreview: "Bevestig je e-mail bij Glamzo",
    confirmEmailBody: "Bedankt voor je registratie bij Glamzo. Bevestig je e-mailadres om je account te beveiligen en alle functies te ontgrendelen.",
    confirmEmailBtn: "E-mail bevestigen",
    confirmEmailNote: "Let op: niet-geverifieerde accounts kunnen geen afspraken maken. Deze link is beperkt geldig.",
    passResetPreview: "Wachtwoord herstellen",
    hello: "Hallo",
    passResetBody: "We hebben een verzoek ontvangen om het wachtwoord van je Glamzo-account te resetten. Klik hieronder om een nieuw wachtwoord in te stellen:",
    passResetBtn: "Wachtwoord resetten",
    passResetNote: "Als je dit niet hebt aangevraagd, kun je deze e-mail veilig negeren. De link verloopt over 24 uur."
  },
  it: {
    bookingConfirmed: "La tua prenotazione è confermata!",
    bookingConfirmedTitle: "Prenotazione Confermata ✅",
    bookingConfirmedBodyPre: "La tua prenotazione presso",
    bookingConfirmedBodyPost: "è stata confermata con successo.",
    professional: "Professionista",
    service: "Servizio",
    date: "Data",
    time: "Ora",
    atConnector: "alle",
    value: "Prezzo",
    reference: "Riferimento",
    bookingFooter: "Puoi visualizzare i dettagli e gestire la prenotazione nell'app.",
    team: "Il team Glamzo",
    bookingCancelled: "La tua prenotazione è stata annullata",
    bookingCancelledTitle: "Prenotazione Annullata ❌",
    bookingCancelledBodyPre: "Ti informiamo che la tua prenotazione presso",
    bookingCancelledBodyPost: "è stata annullata.",
    reason: "Motivo",
    cancelledFooter: "Per domande contatta il salone o prenota un nuovo orario.",
    newBooking: "Nuova prenotazione su Glamzo",
    newBookingTitle: "Nuova Prenotazione Ricevuta! 🎉",
    newBookingBodyPre: "Il cliente",
    newBookingBodyPost: "ha appena effettuato una prenotazione.",
    estimatedValue: "Prezzo Stimato",
    newBookingFooter: "Controlla il tuo calendario sulla piattaforma per maggiori dettagli.",
    subActiveTitle: "Abbonamento Attivo 🚀",
    subActiveBodyPre: "Il tuo abbonamento a",
    subActiveBodyPost: "è stato attivato con successo!",
    planLabel: "Piano",
    todayLabel: "Oggi",
    activation: "Attivazione",
    nextBilling: "Prossimo Addebito",
    subActiveFooter: "Ora hai accesso immediato a tutte le funzionalità avanzate di gestione e marketing.",
    openDashboard: "Apri Dashboard PRO",
    invoiceAvailable: "Accedi alla tua Fattura",
    invoiceBody: "Il pagamento del tuo abbonamento è stato elaborato con successo. La fattura è ora disponibile.",
    invoiceNo: "N. Fattura",
    amountPaid: "Importo Pagato",
    downloadInvoice: "Scarica Fattura",
    paymentFailed: "Metodo di Pagamento Rifiutato ⚠️",
    paymentFailedBodyPre: "Non siamo riusciti a elaborare il rinnovo del tuo abbonamento",
    paymentFailedBodyPost: ".",
    paymentUpdateBefore: "Aggiorna i dati di pagamento entro il",
    paymentUpdateAfter: "per evitare la sospensione.",
    updatePayment: "Aggiorna Pagamento",
    staffPreview: "Le tue credenziali di accesso",
    welcomeStaff: "Benvenuto nel team di ",
    staffBody: "Il tuo account è stato creato con successo. Puoi accedere alla tua dashboard collaboratore su Glamzo con le seguenti credenziali:",
    email: "Email",
    password: "Password",
    ignoreEmail: "Se non aspettavi questa email, puoi ignorarla.",
    anyone: "Qualsiasi",
    accessDashboard: "Accedi alla Dashboard",
    verificationCode: "Il tuo codice di verifica",
    welcome: "Benvenuto/a,",
    thanksForRegistering: "Grazie per esserti registrato su Glamzo. Per garantire la sicurezza del tuo account e continuare, inserisci il seguente codice di verifica:",
    validCode: "Questo codice è valido solo per l'attuale processo di registrazione.",
    confirmEmailPreview: "Conferma la tua email su Glamzo",
    confirmEmailBody: "Grazie per esserti registrato su Glamzo. Conferma il tuo indirizzo email per proteggere l'account e sbloccare tutte le funzionalità.",
    confirmEmailBtn: "Conferma Email",
    confirmEmailNote: "Nota: gli account non verificati non possono effettuare prenotazioni. Questo link ha validità limitata.",
    passResetPreview: "Recupero Password",
    hello: "Ciao",
    passResetBody: "Abbiamo ricevuto una richiesta per reimpostare la password del tuo account Glamzo. Clicca sul pulsante qui sotto per creare una nuova password:",
    passResetBtn: "Reimposta Password",
    passResetNote: "Se non hai richiesto questa operazione, puoi ignorare questa email. Il link scade tra 24 ore."
  }
};
const t = (key: string, lang: string = "pt") => {
  const norm = (lang || "pt").split("-")[0].toLowerCase();
  const dict = translations[norm] || translations.pt;
  return dict[key] || translations.pt[key] || key;
};

export const VerificationCodeEmail = ({ userName, code, lang = 'pt' }: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("verificationCode", lang)} Glamzo</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("welcome", lang)} {userName}!</Heading>
        <Text style={textStyles}>
          {t("thanksForRegistering", lang)}
        </Text>
        <div style={{ background: '#f3f4f6', padding: '16px', borderRadius: '8px', textAlign: 'center', margin: '24px 0' }}>
          <Text style={{ fontSize: '32px', fontWeight: 'bold' as any, letterSpacing: '8px', margin: '0', color: PRIMARY_COLOR }}>
            {code}
          </Text>
        </div>
        <Text style={{...textStyles, fontSize: '14px', color: '#6b7280'}}>
          {t("validCode", lang)}
        </Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const VerificationEmail = ({ userName, confirmationLink, lang = 'pt' }: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("confirmEmailPreview", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("welcome", lang)} {userName}!</Heading>
        <Text style={textStyles}>
          {t("confirmEmailBody", lang)}
        </Text>
        <Button href={confirmationLink} style={buttonStyles}>{t("confirmEmailBtn", lang)}</Button>
        <Text style={{...textStyles, fontSize: '14px', color: '#6b7280'}}>
          {t("confirmEmailNote", lang)}
        </Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const PasswordResetEmail = ({ userName, resetLink, lang = 'pt' }: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("passResetPreview", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("hello", lang)}, {userName}</Heading>
        <Text style={textStyles}>
          {t("passResetBody", lang)}
        </Text>
        <Button href={resetLink} style={buttonStyles}>{t("passResetBtn", lang)}</Button>
        <Text style={{...textStyles, fontSize: '14px', color: '#6b7280'}}>
          {t("passResetNote", lang)}
        </Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const BookingConfirmationEmail = ({ shopName, serviceName, professionalName, date, time, price, reference , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("bookingConfirmed", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("bookingConfirmedTitle", lang)}</Heading>
        <Text style={textStyles}>
          {t("bookingConfirmedBodyPre", lang)} <strong>{shopName}</strong> {t("bookingConfirmedBodyPost", lang)}
        </Text>

        <Section style={{ backgroundColor: '#f3f4f6', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("service", lang)}:</strong> {serviceName}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("professional", lang)}:</strong> {professionalName || t("anyone", lang)}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("date", lang)}:</strong> {date}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("time", lang)}:</strong> {time}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("value", lang)}:</strong> {price}</Text>
          <Text style={{...textStyles, margin: '4px 0', fontSize: '12px', color: '#6b7280'}}>{t("reference", lang)}: {reference}</Text>
        </Section>

        <Text style={textStyles}>{t("bookingFooter", lang)}</Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const BookingCancelledEmail = ({ shopName, serviceName, date, time, reason , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("bookingCancelled", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: '#ef4444'}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("bookingCancelledTitle", lang)}</Heading>
        <Text style={textStyles}>
          {t("bookingCancelledBodyPre", lang)} <strong>{shopName}</strong> {t("bookingCancelledBodyPost", lang)}
        </Text>

        <Section style={{ borderLeft: '4px solid #e5e7eb', paddingLeft: '16px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("service", lang)}:</strong> {serviceName}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("date", lang)}:</strong> {date} {t("atConnector", lang)} {time}</Text>
          {reason && <Text style={{...textStyles, margin: '12px 0 4px', color: '#ef4444'}}><strong>{t("reason", lang)}:</strong> {reason}</Text>}
        </Section>

        <Text style={textStyles}>{t("cancelledFooter", lang)}</Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const NewBookingEmail = ({ customerName, serviceName, date, time, price , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("newBooking", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("newBookingTitle", lang)}</Heading>
        <Text style={textStyles}>
          {t("newBookingBodyPre", lang)} <strong>{customerName}</strong> {t("newBookingBodyPost", lang)}
        </Text>

        <Section style={{ borderLeft: '4px solid #e5e7eb', paddingLeft: '16px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("service", lang)}:</strong> {serviceName}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("date", lang)}:</strong> {date}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("time", lang)}:</strong> {time}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("estimatedValue", lang)}:</strong> {price}</Text>
        </Section>

        <Text style={textStyles}>{t("newBookingFooter", lang)}</Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const SubscriptionActivatedEmail = ({ shopName, planName, nextBillingDate , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("subActiveTitle", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("subActiveTitle", lang)}</Heading>
        <Text style={textStyles}>
          {t("subActiveBodyPre", lang)} <strong>{planName}</strong> {t("subActiveBodyPost", lang)}
        </Text>

        <Section style={{ backgroundColor: '#f3f4f6', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("planLabel", lang)}:</strong> {planName}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("activation", lang)}:</strong> {t("todayLabel", lang)}</Text>
          {nextBillingDate && <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("nextBilling", lang)}:</strong> {nextBillingDate}</Text>}
        </Section>

        <Text style={textStyles}>{t("subActiveFooter", lang)}</Text>
        <Button href="https://glamzo.pt/partner/dashboard" style={buttonStyles}>{t("openDashboard", lang)}</Button>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const InvoiceEmail = ({ invoiceNumber, amount, invoiceUrl , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("invoiceAvailable", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("invoiceAvailable", lang)}</Heading>
        <Text style={textStyles}>{t("invoiceBody", lang)}</Text>

        <Section style={{ backgroundColor: '#f3f4f6', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("invoiceNo", lang)}:</strong> {invoiceNumber}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("amountPaid", lang)}:</strong> {amount}</Text>
        </Section>

        <Button href={invoiceUrl} style={buttonStyles}>{t("downloadInvoice", lang)}</Button>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const PaymentFailedEmail = ({ planName, suspensionDate, updateUrl , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("paymentFailed", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: '#ef4444'}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("paymentFailed", lang)}</Heading>
        <Text style={textStyles}>
          {t("paymentFailedBodyPre", lang)} {planName}{t("paymentFailedBodyPost", lang)}
        </Text>
        <Text style={textStyles}>
          {t("paymentUpdateBefore", lang)} <strong>{suspensionDate}</strong> {t("paymentUpdateAfter", lang)}
        </Text>
        <Button href={updateUrl} style={buttonStyles}>{t("updatePayment", lang)}</Button>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};

export const StaffCredentialsEmail = ({ shopName, email, password , lang = 'pt'}: any) => {
  return (
  <Html>
    <Head />
    <Preview>{t("staffPreview", lang)}</Preview>
    <Body style={mainStyles}>
      <Container style={containerStyles}>
        <Heading style={{...headingStyles, color: PRIMARY_COLOR}}>Glamzo</Heading>
        <Heading style={headingStyles}>{t("welcomeStaff", lang)}{shopName}!</Heading>
        <Text style={textStyles}>
          {t("staffBody", lang)}
        </Text>
        <Section style={{ backgroundColor: '#f3f4f6', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("email", lang)}:</strong> {email}</Text>
          <Text style={{...textStyles, margin: '4px 0'}}><strong>{t("password", lang)}:</strong> {password}</Text>
        </Section>
        <Button href="https://glamzo.pt/staff/login" style={buttonStyles}>{t("accessDashboard", lang)}</Button>
        <Text style={{...textStyles, fontSize: '14px', color: '#6b7280'}}>
          {t("ignoreEmail", lang)}
        </Text>
        <Hr style={hrStyles} />
        <Text style={footerStyles}>{t("team", lang)}</Text>
      </Container>
    </Body>
  </Html>
  );
};
