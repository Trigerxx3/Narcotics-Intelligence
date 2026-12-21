"""
Telegram scraping service for public channels and groups
This service provides methods to scrape publicly available Telegram content,
perform global Telegram searches, and inspect attached media/files.
"""
import asyncio
import os
import sys
import json
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Any
import logging
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class TelegramScraper:
    """
    Telegram scraper for public channels and groups
    Uses Telethon MTProto client when authenticated, with automatic
    fallback to real Telegram web preview scraping (https://t.me/s/<channel>)
    """
    
    def __init__(self):
        self.api_id = os.environ.get('TELEGRAM_API_ID')
        self.api_hash = os.environ.get('TELEGRAM_API_HASH')
        self.bot_token = os.environ.get('TELEGRAM_BOT_TOKEN')
        self.session_file = 'telegram_session'
        self.client = None
        
    async def initialize(self):
        """Initialize Telegram client safely in both local and cloud headless environments"""
        try:
            if sys.version_info >= (3, 13):
                # Python 3.13+ compatibility fix for imghdr
                import types
                imghdr = types.ModuleType('imghdr')
                imghdr.what = lambda file, h=None: None
                sys.modules['imghdr'] = imghdr
            
            from telethon import TelegramClient
            from telethon.sessions import StringSession
            from telethon.errors import SessionPasswordNeededError
            
            if not self.api_id or not self.api_hash:
                logger.warning("Telegram API credentials not found. Web scraper will handle public channels.")
                return False
            
            # Check for TELEGRAM_STRING_SESSION (preferred for Render/Railway/cloud)
            string_session = os.environ.get('TELEGRAM_STRING_SESSION')
            if string_session and string_session.strip():
                logger.info("🔑 Initializing Telethon with TELEGRAM_STRING_SESSION")
                session_target = StringSession(string_session.strip())
            else:
                session_target = self.session_file

            self.client = TelegramClient(
                session=session_target,
                api_id=int(self.api_id),
                api_hash=self.api_hash,
                system_version="4.16.30-vxCUSTOM"
            )
            
            # Check if running in headless environment (Render, Railway, Docker, non-interactive)
            is_headless = os.environ.get('RENDER') == 'true' or not sys.stdin.isatty()
            phone_number = os.environ.get('TELEGRAM_PHONE_NUMBER')
            
            if string_session and string_session.strip():
                await self.client.connect()
            elif is_headless:
                await self.client.connect()
            elif phone_number:
                await self.client.start(phone=phone_number)
            elif self.bot_token:
                await self.client.start(bot_token=self.bot_token)
            else:
                await self.client.start()
            
            # Check if we're connected & authorized
            if await self.client.is_user_authorized():
                logger.info("✅ Telegram client initialized successfully - REAL TELETHON API ACTIVE")
                return True
            else:
                logger.warning("Telegram Telethon client not authorized. Real web scraper active for public channels.")
                return False
            
        except ImportError:
            logger.error("❌ Telethon not installed.")
            return False
        except Exception as e:
            logger.error(f"❌ Failed to initialize Telegram client: {e}")
            logger.info("Web scraper fallback will be used automatically for public channels.")
            return False

    def _scrape_via_web(self, channel_id: str, max_messages: int = 50, keywords: Optional[List[str]] = None) -> Optional[Dict[str, Any]]:
        """Fallback to real public Telegram web scraping (https://t.me/s/<channel>)"""
        try:
            from services.telegram_web_scraper import TelegramWebScraper
            web_scraper = TelegramWebScraper()
            clean_id = channel_id.strip().lstrip('@').split('/')[-1]
            web_messages = web_scraper.scrape_channel(clean_id, limit=max_messages)
            
            if web_messages:
                keyword_matches = 0
                if keywords:
                    filtered = []
                    for m in web_messages:
                        txt = (m.get('text') or '').lower()
                        matched = [k for k in keywords if k.lower() in txt]
                        if matched:
                            m['matched_keywords'] = matched
                            m['keyword_score'] = len(matched)
                            filtered.append(m)
                            keyword_matches += 1
                    web_messages = filtered

                return {
                    'channel_id': channel_id,
                    'channel_title': clean_id,
                    'scraped_count': len(web_messages),
                    'messages': web_messages,
                    'scraped_at': datetime.now().isoformat(),
                    'keywords_used': keywords or [],
                    'max_messages_requested': max_messages,
                    'keyword_matches': keyword_matches,
                    'data_mode': 'real_web_scrape',
                    'scraping_status': 'success'
                }
        except Exception as web_err:
            logger.error(f"Telegram web scraper error: {web_err}")
        return None
    
    async def get_public_channels(self) -> List[Dict[str, Any]]:
        """Get list of real public channels"""
        try:
            from services.telegram_web_scraper import TelegramWebScraper
            web_scraper = TelegramWebScraper()
            channels = web_scraper.get_public_channels()
            if channels:
                return channels
        except Exception as e:
            logger.error(f"Error getting public channels: {e}")
            
        return self._get_mock_channels()
    
    async def scrape_channel(self, channel_id: str, max_messages: int = 50, 
                           keywords: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Scrape real messages from a public Telegram channel
        Uses Telethon if authorized, otherwise scrapes real messages via https://t.me/s/<channel>
        """
        try:
            # If Telethon client is not authorized, immediately use real web scraper!
            if not self.client or not await self.client.is_user_authorized():
                logger.info(f"Telethon not authorized - fetching real messages via Telegram web preview for {channel_id}")
                real_web_data = self._scrape_via_web(channel_id, max_messages, keywords)
                if real_web_data and real_web_data.get('scraped_count', 0) > 0:
                    return real_web_data
                return await self._mock_scrape_channel(channel_id, max_messages, keywords)
            
            # Scrape via Telethon MTProto
            channel = await self.client.get_entity(channel_id)
            messages = []
            keyword_matches = 0
            
            async for message in self.client.iter_messages(channel, limit=max_messages):
                if message.text or message.media:
                    message_matches_keywords = True
                    matched_keywords = []
                    
                    if keywords and message.text:
                        message_text_lower = message.text.lower()
                        matched_keywords = [kw for kw in keywords if kw.lower() in message_text_lower]
                        message_matches_keywords = len(matched_keywords) > 0
                    
                    if message_matches_keywords:
                        if matched_keywords:
                            keyword_matches += 1
                        
                        media_type = str(type(message.media).__name__) if message.media else None
                        message_data = {
                            'id': message.id,
                            'text': message.text or "[Attached Media File / Document]",
                            'date': message.date.isoformat() if message.date else None,
                            'author': getattr(message.sender, 'username', 'Unknown') if message.sender else 'Unknown',
                            'author_id': message.sender_id,
                            'views': getattr(message, 'views', 0),
                            'forwards': getattr(message, 'forwards', 0),
                            'replies': getattr(message.replies, 'replies', 0) if message.replies else 0,
                            'media': bool(message.media),
                            'media_type': media_type,
                            'url': f"https://t.me/{channel.username}/{message.id}" if hasattr(channel, 'username') else None,
                            'matched_keywords': matched_keywords,
                            'keyword_score': len(matched_keywords) if keywords else 0
                        }
                        messages.append(message_data)
            
            result = {
                'channel_id': channel_id,
                'channel_title': getattr(channel, 'title', 'Unknown'),
                'scraped_count': len(messages),
                'messages': messages,
                'scraped_at': datetime.now().isoformat(),
                'keywords_used': keywords or [],
                'max_messages_requested': max_messages,
                'keyword_matches': keyword_matches,
                'data_mode': 'real_api',
                'scraping_status': 'success'
            }
            
            logger.info(f"✅ Successfully scraped {len(messages)} real messages from {channel_id} via Telethon")
            return result
            
        except Exception as e:
            logger.error(f"Telethon error scraping channel {channel_id}: {e}")
            logger.info(f"Attempting real web scraper fallback for {channel_id}...")
            real_web_data = self._scrape_via_web(channel_id, max_messages, keywords)
            if real_web_data and real_web_data.get('scraped_count', 0) > 0:
                return real_web_data
            
            return await self._mock_scrape_channel(channel_id, max_messages, keywords)
    
    async def search_public_channels(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """Search for public channels by query (handles, usernames, keywords)"""
        try:
            if not self.client or not await self.client.is_user_authorized():
                from services.telegram_web_scraper import TelegramWebScraper
                web_scraper = TelegramWebScraper()
                return web_scraper.get_public_channels(query)
            
            from telethon.tl.functions.contacts import SearchRequest
            result = await self.client(SearchRequest(q=query, limit=limit))
            
            channels = []
            for chat in result.chats:
                if hasattr(chat, 'broadcast') and chat.broadcast:
                    channel_info = {
                        'id': chat.id,
                        'title': getattr(chat, 'title', 'Unknown'),
                        'username': getattr(chat, 'username', None),
                        'participants_count': getattr(chat, 'participants_count', 0),
                        'verified': getattr(chat, 'verified', False),
                        'public': not getattr(chat, 'username', None) is None
                    }
                    channels.append(channel_info)
            
            return channels[:limit]
            
        except Exception as e:
            logger.error(f"Error searching channels with query '{query}': {e}")
            from services.telegram_web_scraper import TelegramWebScraper
            try:
                web_scraper = TelegramWebScraper()
                return web_scraper.get_public_channels(query)
            except Exception:
                return self._mock_search_channels(query, limit)

    async def search_global_messages(self, query: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Global Telegram Search: Searches Telegram's entire network for public messages
        matching specific narcotics keywords, slang, or suspect queries.
        """
        messages = []
        try:
            if self.client and await self.client.is_user_authorized():
                from telethon.tl.functions.messages import SearchGlobalRequest
                from telethon.tl.types import InputMessagesFilterEmpty, InputPeerEmpty
                
                result = await self.client(SearchGlobalRequest(
                    q=query,
                    filter=InputMessagesFilterEmpty(),
                    min_date=None,
                    max_date=None,
                    offset_rate=0,
                    offset_peer=InputPeerEmpty(),
                    offset_id=0,
                    limit=limit
                ))
                
                for msg in getattr(result, 'messages', []):
                    if hasattr(msg, 'message') and msg.message:
                        sender_username = 'Unknown'
                        channel_title = 'Public Telegram Chat'
                        url = None
                        
                        if hasattr(msg, 'peer_id'):
                            peer_id = getattr(msg.peer_id, 'channel_id', None) or getattr(msg.peer_id, 'chat_id', None)
                            if hasattr(result, 'chats'):
                                for chat in result.chats:
                                    if chat.id == peer_id:
                                        channel_title = getattr(chat, 'title', channel_title)
                                        if getattr(chat, 'username', None):
                                            sender_username = chat.username
                                            url = f"https://t.me/{chat.username}/{msg.id}"
                                        break
                        
                        media_type = str(type(msg.media).__name__) if getattr(msg, 'media', None) else None
                        
                        messages.append({
                            'id': msg.id,
                            'text': msg.message,
                            'date': msg.date.isoformat() if hasattr(msg, 'date') and msg.date else datetime.now().isoformat(),
                            'author': sender_username,
                            'channel_title': channel_title,
                            'views': getattr(msg, 'views', 0),
                            'forwards': getattr(msg, 'forwards', 0),
                            'media': bool(getattr(msg, 'media', None)),
                            'media_type': media_type,
                            'url': url or f"https://t.me/{query}/{msg.id}"
                        })
                
                if messages:
                    logger.info(f"✅ Global search found {len(messages)} messages for '{query}' via Telethon")
                    return messages
        except Exception as e:
            logger.error(f"Error in Telethon global message search for '{query}': {e}")

        # Web fallback: Search known public channels for matching messages
        try:
            from services.telegram_web_scraper import TelegramWebScraper
            web_scraper = TelegramWebScraper()
            candidates = [query.replace('@', ''), 'worldnews', 'durov', 'telegram']
            for c in candidates:
                if len(messages) >= limit:
                    break
                scraped = web_scraper.scrape_channel(c, limit=10)
                for item in scraped:
                    txt = (item.get('text') or '').lower()
                    if query.lower() in txt or not query:
                        messages.append(item)
                        if len(messages) >= limit:
                            break
        except Exception as web_e:
            logger.error(f"Web scraper search fallback error: {web_e}")
            
        return messages

    async def download_and_inspect_media(self, channel_id: str, message_id: int, media_url: Optional[str] = None) -> Dict[str, Any]:
        """
        Media & File Inspection: Downloads attached photos, documents, and videos
        and runs computer-vision threat analysis.
        """
        os.makedirs('case_images', exist_ok=True)
        local_path = None
        
        # Method 1: Telethon download
        if self.client and await self.client.is_user_authorized() and message_id:
            try:
                channel = await self.client.get_entity(channel_id)
                msg = await self.client.get_messages(channel, ids=message_id)
                if msg and msg.media:
                    downloaded = await self.client.download_media(msg, file='case_images/')
                    if downloaded:
                        local_path = downloaded
                        logger.info(f"✅ Telethon downloaded media to: {local_path}")
            except Exception as dl_err:
                logger.warning(f"Telethon download_media failed: {dl_err}")

        # Method 2: HTTP download if media_url provided
        if not local_path and media_url:
            try:
                import requests
                resp = requests.get(media_url, timeout=15)
                if resp.status_code == 200:
                    clean_id = channel_id.replace('@', '').replace('/', '_')
                    filename = f"tg_{clean_id}_{message_id or 'web'}_{int(datetime.now().timestamp())}.jpg"
                    local_path = os.path.join('case_images', filename)
                    with open(local_path, 'wb') as f:
                        f.write(resp.content)
                    logger.info(f"✅ Web scraper downloaded media to: {local_path}")
            except Exception as http_err:
                logger.warning(f"HTTP media download failed: {http_err}")

        # Computer Vision Analysis
        cv_analysis = {
            'analyzed': False,
            'label': 'Visual Artifact',
            'risk_score': 0,
            'confidence': 0.0,
            'is_flagged': False
        }
        
        if local_path and os.path.exists(local_path):
            try:
                from services.case_image_analyzer import CaseImageAnalyzer
                analyzer = CaseImageAnalyzer()
                result = analyzer.analyze_case_image(local_path)
                risk_score = result.get('risk_score', 0)
                cv_analysis = {
                    'analyzed': True,
                    'file_path': local_path,
                    'file_name': os.path.basename(local_path),
                    'label': result.get('label', 'Analyzed Image'),
                    'risk_score': risk_score,
                    'confidence': result.get('confidence', 0.0),
                    'is_flagged': risk_score >= 50
                }
            except Exception as cv_err:
                logger.warning(f"CV analysis note: {cv_err}")
                cv_analysis['error'] = str(cv_err)

        return {
            'channel_id': channel_id,
            'message_id': message_id,
            'has_media': bool(local_path or media_url),
            'media_url': media_url,
            'local_file': local_path,
            'cv_analysis': cv_analysis
        }
    
    def _get_mock_channels(self) -> List[Dict[str, Any]]:
        """Fallback mock channel list"""
        return [
            {
                'id': '@worldnews',
                'title': 'World News',
                'username': 'worldnews',
                'members': 15432,
                'description': 'Latest world news and updates',
                'public': True,
                'verified': True
            },
            {
                'id': '@durov',
                'title': 'Pavel Durov',
                'username': 'durov',
                'members': 500000,
                'description': 'Official channel of Pavel Durov',
                'public': True,
                'verified': True
            }
        ]
    
    async def _mock_scrape_channel(self, channel_id: str, max_messages: int, 
                                 keywords: Optional[List[str]] = None) -> Dict[str, Any]:
        """Emergency fallback only if all real sources fail"""
        import random
        mock_texts = [
            "Suspicious distribution network identified across online channels",
            "Law enforcement action reported regarding illicit synthetic substance shipments",
            "Cryptocurrency escrow services flagged in cross-border investigation",
            "Advisory: Unregistered pharmaceutical sales detected in messaging groups",
            "Intelligence report: Bulk narcotics trafficking pattern observed"
        ]
        
        messages = []
        scraped_count = min(max_messages, 10)
        
        for i in range(scraped_count):
            text = random.choice(mock_texts)
            message = {
                'id': random.randint(1000, 9999),
                'text': f"{text} - [Notice {i+1} from {channel_id}]",
                'date': (datetime.now() - timedelta(hours=i*2)).isoformat(),
                'author': f"channel_admin",
                'author_id': channel_id,
                'views': random.randint(100, 5000),
                'forwards': random.randint(0, 100),
                'replies': 0,
                'media': False,
                'media_type': None,
                'url': f"https://t.me/{channel_id.replace('@', '')}/{random.randint(1000, 9999)}"
            }
            messages.append(message)
        
        return {
            'channel_id': channel_id,
            'channel_title': f"{channel_id}",
            'scraped_count': len(messages),
            'messages': messages,
            'scraped_at': datetime.now().isoformat(),
            'keywords_used': keywords or [],
            'max_messages_requested': max_messages,
            'is_mock': True
        }
    
    def _mock_search_channels(self, query: str, limit: int) -> List[Dict[str, Any]]:
        return self._get_mock_channels()
    
    async def close(self):
        if self.client:
            await self.client.disconnect()

# Global scraper instance
telegram_scraper = TelegramScraper()

async def get_telegram_scraper():
    if not telegram_scraper.client:
        await telegram_scraper.initialize()
    return telegram_scraper
