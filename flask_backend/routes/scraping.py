"""
Scraping management API routes
"""
from flask import Blueprint, jsonify, request
from auth import require_auth, require_role
from models.user import SystemUser
from models.source import Source
from models.content import Content
from models.keyword import Keyword
from extensions import db
from sqlalchemy import func, desc
from datetime import datetime, timedelta
import json
import uuid
import asyncio

# Lazy-safe service imports to avoid module import failures
try:
	from services.telegram_scraper import get_telegram_scraper
except Exception:
	get_telegram_scraper = None

try:
	from services.instagram_scraper_service import InstagramScraperService
except Exception:
	InstagramScraperService = None

try:
	from services.whatsapp_scraper import get_whatsapp_scraper
except Exception:
	get_whatsapp_scraper = None

try:
	from services.telegram_web_scraper import TelegramWebScraper
except Exception:
	TelegramWebScraper = None

scraping_bp = Blueprint('scraping', __name__)

# Mock scraping job storage (in production, this would be in the database)
scraping_jobs = {}

@scraping_bp.route('/stats', methods=['GET'])
@require_auth
@require_role('Admin')
def get_scraping_stats():
	"""Get comprehensive scraping statistics"""
	try:
		# Calculate stats from actual data and mock jobs
		total_jobs = len(scraping_jobs)
		active_jobs = sum(1 for j in scraping_jobs.values() if j.get('status') == 'running')
		paused_jobs = sum(1 for j in scraping_jobs.values() if j.get('status') == 'paused')
		
		# Content stats
		total_content = Content.query.count() if Content.query else 0
		content_today = Content.query.filter(
			Content.created_at >= datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
		).count() if Content.query else 0
		
		# Platform breakdown
		platforms = {
			'telegram': {
				'jobs': sum(1 for j in scraping_jobs.values() if j.get('platform') == 'telegram'),
				'content': 0
			},
			'instagram': {
				'jobs': sum(1 for j in scraping_jobs.values() if j.get('platform') == 'instagram'),
				'content': 0
			},
			'whatsapp': {
				'jobs': sum(1 for j in scraping_jobs.values() if j.get('platform') == 'whatsapp'),
				'content': 0
			}
		}
		
		# Compute content per platform
		latest_content = Content.query.order_by(desc(Content.created_at)).limit(500).all()
		for item in latest_content:
			source = getattr(item, 'source', None)
			platform = getattr(getattr(source, 'platform', None), 'value', '').lower() if source else ''
			if platform in platforms:
				platforms[platform]['content'] += 1
		
		# Mock top sources (could query sources table)
		top_sources = []
		
		return jsonify({
			'totalJobs': total_jobs,
			'activeJobs': active_jobs,
			'pausedJobs': paused_jobs,
			'totalContent': total_content,
			'todayScraped': content_today,
			'averagePerDay': max(content_today, 0),
			'platforms': platforms,
			'topSources': top_sources
		})
	except Exception as e:
		return jsonify({'error': str(e)}), 500

@scraping_bp.route('/jobs', methods=['GET', 'POST'])
@require_auth
@require_role('Admin')
def manage_scraping_jobs():
    """Get all scraping jobs or create new one"""
    if request.method == 'GET':
        try:
            jobs_list = []
            for job_id, job in scraping_jobs.items():
                jobs_list.append({
                    'id': job_id,
                    'name': job['name'],
                    'platform': job['platform'],
                    'target': job['target'],
                    'targetType': job['targetType'],
                    'status': job['status'],
                    'schedule': job['schedule'],
                    'lastRun': job['lastRun'],
                    'nextRun': job['nextRun'],
                    'totalScraped': job['totalScraped'],
                    'newItems': job['newItems'],
                    'errors': job['errors'],
                    'isActive': job['isActive'],
                    'settings': job['settings'],
                    'createdAt': job['createdAt'],
                    'updatedAt': job['updatedAt']
                })
            
            return jsonify(jobs_list)
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    elif request.method == 'POST':
        try:
            data = request.get_json()
            
            job_id = str(uuid.uuid4())
            new_job = {
                'id': job_id,
                'name': data.get('name'),
                'platform': data.get('platform'),
                'target': data.get('target'),
                'targetType': data.get('targetType'),
                'status': 'stopped',
                'schedule': data.get('schedule'),
                'lastRun': 'Never',
                'nextRun': 'Manual',
                'totalScraped': 0,
                'newItems': 0,
                'errors': 0,
                'isActive': True,
                'settings': data.get('settings', {}),
                'createdAt': datetime.now().isoformat(),
                'updatedAt': datetime.now().isoformat()
            }
            
            scraping_jobs[job_id] = new_job
            
            return jsonify(new_job)
            
        except Exception as e:
            return jsonify({'error': str(e)}), 500

@scraping_bp.route('/jobs/<job_id>/control', methods=['POST'])
@require_auth
@require_role('Admin')
def control_scraping_job(job_id):
    """Control scraping job (start, pause, stop, delete)"""
    try:
        data = request.get_json()
        action = data.get('action')
        
        if job_id not in scraping_jobs:
            return jsonify({'error': 'Job not found'}), 404
        
        job = scraping_jobs[job_id]
        
        if action == 'start':
            job['status'] = 'running'
            job['lastRun'] = datetime.now().isoformat()
            # In production, this would trigger the actual scraping process
            
        elif action == 'pause':
            job['status'] = 'paused'
            
        elif action == 'stop':
            job['status'] = 'stopped'
            
        elif action == 'delete':
            del scraping_jobs[job_id]
            return jsonify({'message': 'Job deleted successfully'})
        
        else:
            return jsonify({'error': 'Invalid action'}), 400
        
        job['updatedAt'] = datetime.now().isoformat()
        
        return jsonify({
            'id': job_id,
            'status': job['status'],
            'message': f'Job {action}ed successfully'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/jobs/<job_id>/toggle', methods=['POST'])
@require_auth
@require_role('Admin')
def toggle_scraping_job(job_id):
    """Toggle job active status"""
    try:
        if job_id not in scraping_jobs:
            return jsonify({'error': 'Job not found'}), 404
        
        job = scraping_jobs[job_id]
        job['isActive'] = not job['isActive']
        job['updatedAt'] = datetime.now().isoformat()
        
        return jsonify({
            'id': job_id,
            'isActive': job['isActive']
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/jobs/<job_id>/run', methods=['POST'])
@require_auth
@require_role('Admin')
def run_scraping_job_now(job_id):
    """Run scraping job immediately"""
    try:
        if job_id not in scraping_jobs:
            return jsonify({'error': 'Job not found'}), 404
        
        job = scraping_jobs[job_id]
        job['status'] = 'running'
        job['lastRun'] = datetime.now().isoformat()
        job['updatedAt'] = datetime.now().isoformat()
        
        platform = (job.get('platform') or '').lower()
        target = job.get('target') or ''
        target_type = (job.get('targetType') or '').lower()
        settings = job.get('settings') or {}
        max_items = int(settings.get('maxItems') or 10)
        
        new_items = 0
        message = 'Job started successfully'
        
        try:
            if platform == 'instagram':
                svc = InstagramScraperService()
                if target_type == 'profile':
                    result = svc.scrape_profile(target)
                elif target_type == 'hashtag':
                    result = svc.scrape_hashtag(target.lstrip('#'), max_items)
                elif target_type == 'post':
                    result = svc.scrape_post(target)
                else:
                    return jsonify({'error': f'Unsupported targetType for Instagram: {target_type}'}), 400
                
                if 'error' in result:
                    job['errors'] = job.get('errors', 0) + 1
                    job['status'] = 'stopped'
                    job['updatedAt'] = datetime.now().isoformat()
                    return jsonify({'id': job_id, 'status': job['status'], 'message': result['error']}), 200
                
                posts = result.get('posts', [])
                new_items = len(posts)
                message = f"Instagram {target_type} scraped: {new_items} posts"
            else:
                # Fallback: simulate activity for other platforms until wired
                import random
                new_items = random.randint(5, 50)
                message = f"Simulated run completed: {new_items} new items"
        except Exception as scrape_error:
            job['errors'] = job.get('errors', 0) + 1
            job['status'] = 'stopped'
            job['updatedAt'] = datetime.now().isoformat()
            return jsonify({'id': job_id, 'status': job['status'], 'message': f'Error: {str(scrape_error)}'}), 200
        
        job['newItems'] = int(new_items)
        job['totalScraped'] = int(job.get('totalScraped', 0)) + int(new_items)
        job['status'] = 'stopped'
        job['updatedAt'] = datetime.now().isoformat()
        
        return jsonify({
            'id': job_id,
            'status': job['status'],
            'message': message,
            'newItems': job['newItems'],
            'totalScraped': job['totalScraped']
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/content', methods=['GET'])
@require_auth
@require_role('Admin')
def get_scraped_content():
    """Get scraped content"""
    try:
        limit = request.args.get('limit', 100, type=int)
        
        # Get real content from database
        content_items = Content.query.order_by(desc(Content.created_at)).limit(limit).all()
        content_data = []
        
        for item in content_items:
            # Get source information for platform
            source = item.source if hasattr(item, 'source') else None
            platform = source.platform.value if source and hasattr(source.platform, 'value') else 'unknown'
            
            # Mock engagement data (in production, this would be stored)
            import random
            engagement = {
                'likes': random.randint(0, 1000),
                'comments': random.randint(0, 100),
                'shares': random.randint(0, 50)
            }
            
            media_url = item.analysis_data.get('media_url') if (item.analysis_data and isinstance(item.analysis_data, dict)) else None
            media_urls = [media_url] if media_url else []
            
            item_url = item.url or ''
            if not item_url and source and source.source_handle:
                clean_handle = source.source_handle.replace('@', '').strip()
                if clean_handle:
                    item_url = f"https://t.me/{clean_handle}"

            content_data.append({
                'id': str(item.id),
                'jobId': 'scraped-telegram',
                'platform': platform,
                'author': item.author or 'Unknown',
                'text': item.text[:500] if item.text else '',
                'url': item.url or '',
                'url': item_url,
                'mediaUrls': media_urls,
                'timestamp': item.created_at.isoformat() if item.created_at else datetime.now().isoformat(),
                'scrapedAt': item.created_at.isoformat() if item.created_at else datetime.now().isoformat(),
                'keywordMatches': item.keywords if item.keywords else [],
                'sentiment': item.sentiment_score or 0,
                'suspicion_score': item.suspicion_score or 0,
                'intent': item.intent or 'Unknown',
                'risk_level': item.risk_level.value if hasattr(item.risk_level, 'value') else str(item.risk_level or 'LOW'),
                'engagement': engagement,
                'processed': True,
                'flagged': bool(item.is_flagged or (item.suspicion_score and item.suspicion_score >= 50))
            })
        
        return jsonify(content_data)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/content/<int:content_id>', methods=['DELETE'])
@require_auth
@require_role('Admin')
def delete_scraped_content(content_id: int):
    """Delete a scraped content item by ID"""
    try:
        content = Content.query.get(content_id)
        if not content:
            return jsonify({'error': 'Content not found'}), 404
        
        db.session.delete(content)
        db.session.commit()
        
        return jsonify({'status': 'success', 'message': 'Content deleted'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/export/<data_type>', methods=['GET'])
@require_auth
@require_role('Admin')
def export_scraping_data(data_type):
    """Export scraping data"""
    try:
        if data_type == 'jobs':
            data = list(scraping_jobs.values())
        elif data_type == 'content':
            # Export content from database
            content_items = Content.query.all()
            data = [item.to_dict() for item in content_items]
        else:
            return jsonify({'error': 'Invalid data type'}), 400
        
        return jsonify({
            'type': data_type,
            'count': len(data),
            'data': data,
            'exported_at': datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Telegram-specific endpoints
@scraping_bp.route('/telegram/status', methods=['GET'])
@require_auth
@require_role('Admin')
def get_telegram_status():
    """Get Telegram scraper status"""
    try:
        from services.telegram_scraper import get_telegram_scraper
        import asyncio
        
        # Check if scraper is initialized
        scraper = asyncio.run(get_telegram_scraper())
        
        if scraper.client:
            return jsonify({
                'status': 'connected',
                'api_client_initialized': True,
                'data_mode': 'real_api',
                'message': 'Telegram API ready for scraping',
                'session_file': scraper.session_file,
                'api_configured': bool(scraper.api_id and scraper.api_hash)
            })
        else:
            return jsonify({
                'status': 'disconnected',
                'api_client_initialized': False,
                'data_mode': 'mock_data',
                'message': 'Telegram API not configured - using mock data',
                'setup_required': True
            })
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'api_client_initialized': False,
            'data_mode': 'mock_data',
            'message': f'Error checking Telegram status: {str(e)}',
            'setup_required': True
        }), 500

@scraping_bp.route('/telegram/channels', methods=['GET'])
@require_auth
@require_role('Admin')
def get_telegram_channels():
    """Get available Telegram channels for scraping"""
    try:
        # Use asyncio to call async methods
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            telegram_scraper = loop.run_until_complete(get_telegram_scraper())
            channels = loop.run_until_complete(telegram_scraper.get_public_channels())
        finally:
            loop.close()
        
        return jsonify(channels)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/telegram/scrape', methods=['POST'])
@require_auth
@require_role('Admin')
def scrape_telegram_channel():
    """Scrape a Telegram channel manually"""
    try:
        # Accept JSON body, form data, or query params
        data = request.get_json(silent=True) or {}
        channel_id = (
            data.get('channel_id') or
            data.get('channel') or
            data.get('username') or
            data.get('target') or
            request.form.get('channel_id') or
            request.form.get('channel') or
            request.args.get('channel_id') or
            request.args.get('channel') or
            request.args.get('username') or
            request.args.get('target')
        )
        if channel_id:
            channel_id = channel_id.lstrip('@').strip()
        
        max_messages = (
            data.get('max_messages') or
            data.get('limit') or
            request.form.get('max_messages') or
            request.args.get('max_messages') or
            request.args.get('limit') or 50
        )
        try:
            max_messages = int(max_messages)
        except Exception:
            max_messages = 50
        
        keywords = (
            data.get('keywords') or
            request.form.get('keywords') or
            request.args.get('keywords') or
            []
        )
        if isinstance(keywords, str):
            # allow comma-separated string
            keywords = [k.strip() for k in keywords.split(',') if k.strip()]
        if isinstance(keywords, list):
            keywords = [str(k).strip() for k in keywords if str(k).strip()]
        
        if not channel_id:
            return jsonify({'error': 'Channel ID is required (use channel_id or channel or username).'}), 400
        
        if get_telegram_scraper is None:
            # Fallback to web scraper if available
            if TelegramWebScraper is None:
                return jsonify({'error': 'Telegram scraper not available on server'}), 500
            web_scraper = TelegramWebScraper()
            messages = web_scraper.scrape_channel(channel_id, limit=max_messages)
            if keywords:
                filtered_messages = []
                for message in messages:
                    text_value = (message.get('text') or '')
                    text_lower = text_value.lower()
                    matched_keywords = [k for k in keywords if k.lower() in text_lower]
                    if matched_keywords:
                        message['matched_keywords'] = matched_keywords
                        filtered_messages.append(message)
                messages = filtered_messages
            scrape_result = { 'channel_title': channel_id, 'messages': messages }
        else:
            # Use asyncio to call async scraping methods, including getting the scraper
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                telegram_scraper = loop.run_until_complete(get_telegram_scraper())
                scrape_result = loop.run_until_complete(
                    telegram_scraper.scrape_channel(channel_id, max_messages, keywords)
                )
            finally:
                loop.close()
        
        # Store and pass through NLP & Threat Scoring Intelligence Pipeline
        scraped_count = 0
        created_content_ids = []
        high_risk_ids = []
        try:
            # Find or create source
            source = Source.query.filter_by(source_handle=channel_id).first()
            if not source:
                from models.source import PlatformType, SourceType
                source = Source(
                    platform=PlatformType.TELEGRAM,
                    source_handle=channel_id,
                    source_name=scrape_result.get('channel_title', f"Channel {channel_id}"),
                    source_type=SourceType.CHANNEL,
                    description=f"Auto-created for scraping {channel_id}",
                    is_active=True
                )
                db.session.add(source)
                db.session.flush()
            
            from services.content_analysis import analyze_content
            from models.content import ContentStatus, RiskLevel, ContentType

            # Store scraped messages & run intelligence pipeline analysis
            for message in scrape_result.get('messages', []):
                try:
                    text_content = message.get('text', '') or ''
                    
                    # Run NLP & Threat Scoring Engine
                    analysis = analyze_content(text_content)
                    score = getattr(analysis, 'suspicion_score', 0)
                    
                    if score >= 75:
                        risk = RiskLevel.CRITICAL
                    elif score >= 50:
                        risk = RiskLevel.HIGH
                    elif score >= 25:
                        risk = RiskLevel.MEDIUM
                    else:
                        risk = RiskLevel.LOW
                    
                    detected_keywords = list(set(
                        (message.get('matched_keywords') or []) + 
                        (getattr(analysis, 'matched_keywords', []) or [])
                    ))
                    
                    media_url = message.get('media_url')
                    has_media = message.get('media', False)
                    content_type = ContentType.IMAGE if message.get('media_type') == 'photo' else (ContentType.VIDEO if message.get('media_type') == 'video' else ContentType.TEXT)

                    content = Content(
                        source_id=source.id,
                        text=text_content,
                        author=message.get('author', 'Unknown'),
                        url=message.get('url', ''),
                        content_type=content_type,
                        keywords=detected_keywords,
                        suspicion_score=score,
                        intent=getattr(analysis, 'intent', 'Unknown'),
                        is_flagged=getattr(analysis, 'is_flagged', False) or score >= 50,
                        risk_level=risk,
                        status=ContentStatus.ANALYZED,
                        analysis_summary=f"Threat Score: {score}/100 | Intent: {getattr(analysis, 'intent', 'Unknown')} | Channel: @{channel_id}",
                        analysis_data={
                            **(getattr(analysis, 'analysis_data', {}) or {}),
                            'media_url': media_url,
                            'has_media': has_media,
                            'media_type': message.get('media_type'),
                            'views': message.get('views', 0),
                            'forwards': message.get('forwards', 0)
                        }
                    )
                    db.session.add(content)
                    db.session.flush()
                    
                    scraped_count += 1
                    created_content_ids.append(content.id)
                    if score >= 40 or content.is_flagged:
                        high_risk_ids.append(content.id)
                    
                except Exception as content_error:
                    print(f"Error creating content: {content_error}")
                    continue
            
            db.session.commit()

            # Auto-link to active investigation case if available
            current_user = getattr(request, 'current_user', None)
            target_case_id = data.get('case_id')
            if not target_case_id and current_user:
                try:
                    from models.active_case import ActiveCase
                    ac = ActiveCase.query.filter_by(user_id=current_user.id).first()
                    if ac:
                        target_case_id = ac.case_id
                except Exception:
                    pass

            linked_case_count = 0
            if target_case_id and created_content_ids:
                try:
                    from services.case_service import CaseService
                    cs = CaseService()
                    to_link = high_risk_ids if high_risk_ids else created_content_ids[:10]
                    success, msg, count = cs.link_content_to_case(target_case_id, to_link)
                    if success:
                        linked_case_count = count
                        from services.activity_tracker import activity_tracker
                        activity_tracker.track_activity(
                            case_id=target_case_id,
                            activity_type='TELEGRAM_SCRAPE',
                            title=f"Telegram Intelligence Linked: @{channel_id}",
                            description=f"Ingested {scraped_count} messages from @{channel_id}. Automatically triaged and linked {count} evidence items.",
                            user_id=current_user.id if current_user else None
                        )
                except Exception as link_err:
                    print(f"Case linking note: {link_err}")
            
        except Exception as db_error:
            db.session.rollback()
            print(f"Error storing scraped data: {db_error}")
        
        # Return fields matching frontend expectations too
        return jsonify({
            'channel_id': channel_id,
            'channel': channel_id,
            'scraped_count': scraped_count,
            'saved_to_db': scraped_count,
            'high_risk_count': len(high_risk_ids),
            'linked_to_case': target_case_id,
            'linked_case_count': linked_case_count,
            'total_messages': len(scrape_result.get('messages', [])),
            'keywords_used': keywords,
            'message': f'Successfully scraped and triaged {scraped_count} messages from {channel_id}',
            'scrape_result': scrape_result
        })
        
    except Exception as e:
        return jsonify({'error': f'Telegram scraping failed: {str(e)}'}), 500

@scraping_bp.route('/telegram/global-search', methods=['POST'])
@require_auth
def search_telegram_global():
    """
    Global Telegram Search: Searches across public channels and messages
    matching target keywords or drug slang, passes results through the
    NLP & Threat Scoring Engine, and returns intelligence cards.
    """
    try:
        data = request.get_json(silent=True) or {}
        query = (data.get('query') or data.get('q') or '').strip()
        limit = int(data.get('limit') or 20)
        search_type = data.get('search_type') or 'all'
        
        if not query:
            return jsonify({'error': 'Search query is required.'}), 400
        
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            telegram_scraper = loop.run_until_complete(get_telegram_scraper())
            
            raw_messages = loop.run_until_complete(
                telegram_scraper.search_global_messages(query, limit=limit)
            )
            raw_channels = []
            if search_type in ['channels', 'all']:
                raw_channels = loop.run_until_complete(
                    telegram_scraper.search_public_channels(query, limit=min(limit, 10))
                )
        finally:
            loop.close()
            
        # Feed all message hits through the NLP & Threat Scoring Engine
        from services.content_analysis import analyze_content
        analyzed_results = []
        threat_summary = {'critical': 0, 'high': 0, 'medium': 0, 'low': 0}
        
        for msg in raw_messages:
            txt = msg.get('text', '')
            analysis = analyze_content(txt)
            score = getattr(analysis, 'suspicion_score', 0)
            
            if score >= 75:
                threat_summary['critical'] += 1
                risk_str = 'CRITICAL'
            elif score >= 50:
                threat_summary['high'] += 1
                risk_str = 'HIGH'
            elif score >= 25:
                threat_summary['medium'] += 1
                risk_str = 'MEDIUM'
            else:
                threat_summary['low'] += 1
                risk_str = 'LOW'

            analyzed_results.append({
                'id': msg.get('id'),
                'text': txt,
                'author': msg.get('author', 'Unknown'),
                'channel_title': msg.get('channel_title', 'Telegram Post'),
                'date': msg.get('date'),
                'views': msg.get('views', 0),
                'forwards': msg.get('forwards', 0),
                'media': msg.get('media', False),
                'media_type': msg.get('media_type'),
                'media_url': msg.get('media_url'),
                'url': msg.get('url'),
                'suspicion_score': score,
                'intent': getattr(analysis, 'intent', 'Unknown'),
                'is_flagged': getattr(analysis, 'is_flagged', False) or score >= 50,
                'risk_level': risk_str,
                'matched_keywords': getattr(analysis, 'matched_keywords', []) or []
            })
            
        # Sort results by threat score descending
        analyzed_results.sort(key=lambda x: x['suspicion_score'], reverse=True)
        
        return jsonify({
            'query': query,
            'total_messages_found': len(analyzed_results),
            'total_channels_found': len(raw_channels),
            'channels': raw_channels,
            'messages': analyzed_results,
            'threat_summary': threat_summary,
            'status': 'success'
        })
    except Exception as e:
        return jsonify({'error': f'Global Telegram search failed: {str(e)}'}), 500

@scraping_bp.route('/telegram/inspect-media', methods=['POST'])
@require_auth
def inspect_telegram_media():
    """
    Media & File Inspection: Downloads attached photos, documents, and videos
    associated with suspect messages and runs Computer-Vision threat analysis.
    """
    try:
        data = request.get_json(silent=True) or {}
        channel_id = (data.get('channel_id') or data.get('channel') or '').lstrip('@').strip()
        message_id = int(data.get('message_id') or 0)
        media_url = data.get('media_url')
        
        if not channel_id and not media_url:
            return jsonify({'error': 'Channel ID or media URL is required.'}), 400
            
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            telegram_scraper = loop.run_until_complete(get_telegram_scraper())
            inspection_result = loop.run_until_complete(
                telegram_scraper.download_and_inspect_media(channel_id, message_id, media_url)
            )
        finally:
            loop.close()
            
        return jsonify({
            'status': 'success',
            'inspection': inspection_result
        })
    except Exception as e:
        return jsonify({'error': f'Media inspection failed: {str(e)}'}), 500

@scraping_bp.route('/telegram/save-to-case', methods=['POST'])
@require_auth
def save_telegram_hit_to_case():
    """Save an individual Telegram intelligence hit directly to active or specified case"""
    try:
        data = request.get_json(silent=True) or {}
        text = data.get('text', '')
        author = data.get('author', 'Unknown')
        channel = (data.get('channel') or 'Telegram').lstrip('@')
        url = data.get('url', '')
        if not url and channel and channel.lower() not in ['telegram', 'unknown']:
            url = f"https://t.me/{channel}"
        case_id = data.get('case_id')
        score = int(data.get('suspicion_score') or 0)
        intent = data.get('intent') or 'Unknown'
        keywords = data.get('keywords') or []
        
        current_user = getattr(request, 'current_user', None)
        if not case_id and current_user:
            from models.active_case import ActiveCase
            ac = ActiveCase.query.filter_by(user_id=current_user.id).first()
            if ac:
                case_id = ac.case_id
                
        if not case_id:
            return jsonify({'error': 'No active investigation case selected. Please activate a case first.'}), 400
            
        # Create or find source
        source = Source.query.filter_by(source_handle=channel).first()
        if not source:
            from models.source import PlatformType, SourceType
            source = Source(
                platform=PlatformType.TELEGRAM,
                source_handle=channel,
                source_name=f"Telegram @{channel}",
                source_type=SourceType.CHANNEL,
                is_active=True
            )
            db.session.add(source)
            db.session.flush()
            
        from models.content import Content, ContentStatus, RiskLevel, ContentType
        content = Content(
            source_id=source.id,
            text=text,
            author=author,
            url=url,
            content_type=ContentType.TEXT,
            keywords=keywords,
            suspicion_score=score,
            intent=intent,
            is_flagged=score >= 50,
            risk_level=RiskLevel.CRITICAL if score >= 75 else RiskLevel.HIGH if score >= 50 else RiskLevel.MEDIUM if score >= 25 else RiskLevel.LOW,
            status=ContentStatus.ANALYZED,
            analysis_summary=f"Telegram Intelligence Evidence. Threat score: {score}/100. Intent: {intent}."
        )
        db.session.add(content)
        db.session.commit()
        
        from services.case_service import CaseService
        cs = CaseService()
        cs.link_content_to_case(case_id, [content.id])
        
        try:
            from services.activity_tracker import activity_tracker
            activity_tracker.track_activity(
                case_id=case_id,
                activity_type='EVIDENCE_LINKED',
                title=f"Telegram Intelligence Evidence Linked",
                description=f"Evidence linked from @{channel} (Author: {author}). Threat Score: {score}/100",
                user_id=current_user.id if current_user else None
            )
        except Exception:
            pass
            
        return jsonify({
            'status': 'success',
            'message': f'Intelligence hit successfully linked to Case #{case_id}',
            'content_id': content.id,
            'case_id': case_id
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Instagram-specific endpoints
@scraping_bp.route('/instagram/profiles', methods=['GET'])
@require_auth
@require_role('Admin')
def get_instagram_profiles():
    """Get Instagram profiles for scraping"""
    try:
        # Get real Instagram scraper
        instagram_scraper = InstagramScraperService()
        
        # Search for some popular cybersecurity accounts
        search_queries = ['cybersecurity', 'infosec', 'hacking']
        all_profiles = []
        
        for query in search_queries:
            try:
                profiles = instagram_scraper.search_users(query, limit=5)
                all_profiles.extend(profiles)
            except Exception as search_error:
                print(f"Error searching for {query}: {search_error}")
                continue
        
        # Remove duplicates and limit results
        seen_usernames = set()
        unique_profiles = []
        for profile in all_profiles:
            if profile['username'] not in seen_usernames:
                seen_usernames.add(profile['username'])
                unique_profiles.append(profile)
                if len(unique_profiles) >= 10:
                    break
        
        return jsonify(unique_profiles)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/instagram/scrape', methods=['POST'])
@require_auth
@require_role('Admin')
def scrape_instagram_profile():
    """Scrape an Instagram profile manually"""
    try:
        data = request.get_json()
        username = data.get('username')
        max_posts = data.get('max_posts', 20)
        
        if not username:
            return jsonify({'error': 'Username is required'}), 400
        
        # Get real Instagram scraper
        instagram_scraper = InstagramScraperService()
        
        # Scrape the profile
        scrape_result = instagram_scraper.scrape_profile(username, max_posts)
        
        # Store scraped data in database
        scraped_count = 0
        try:
            # Find or create source
            source = Source.query.filter_by(source_handle=f"@{username}").first()
            if not source:
                from models.source import PlatformType, SourceType
                user_info = scrape_result.get('user_info', {})
                source = Source(
                    platform=PlatformType.INSTAGRAM,
                    source_handle=f"@{username}",
                    source_name=user_info.get('full_name', username),
                    source_type=SourceType.PROFILE,
                    description=f"Instagram profile: {username}",
                    is_active=True
                )
                db.session.add(source)
                db.session.flush()
            
            # Store scraped posts
            for post in scrape_result.get('posts', []):
                try:
                    content = Content(
                        source_id=source.id,
                        text=post.get('caption', ''),
                        author=username,
                        url=post.get('url', ''),
                        keywords=post.get('hashtags', []),
                        analysis_summary=f"Instagram post from @{username}"
                    )
                    db.session.add(content)
                    scraped_count += 1
                    
                except Exception as content_error:
                    print(f"Error creating content: {content_error}")
                    continue
            
            db.session.commit()
            
        except Exception as db_error:
            db.session.rollback()
            print(f"Error storing Instagram data: {db_error}")
        
        return jsonify({
            'username': username,
            'scraped_count': scraped_count,
            'total_posts': len(scrape_result.get('posts', [])),
            'message': f'Successfully scraped {scraped_count} posts from @{username}',
            'scrape_result': scrape_result
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# WhatsApp-specific endpoints (limited to public groups)
@scraping_bp.route('/whatsapp/groups', methods=['GET'])
@require_auth
@require_role('Admin')
def get_whatsapp_groups():
    """Get WhatsApp Business API information"""
    try:
        # Get real WhatsApp scraper
        whatsapp_scraper = get_whatsapp_scraper()
        
        # Get business profile and phone numbers
        business_profile = whatsapp_scraper.get_business_profile()
        phone_numbers = whatsapp_scraper.get_phone_numbers()
        webhook_info = whatsapp_scraper.get_webhook_setup_info()
        
        return jsonify({
            'business_profile': business_profile,
            'phone_numbers': phone_numbers,
            'webhook_info': webhook_info,
            'note': 'WhatsApp does not allow traditional scraping. Use Business API for official messaging.'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/whatsapp/webhook', methods=['GET', 'POST'])
def whatsapp_webhook():
    """Handle WhatsApp Business API webhooks"""
    try:
        whatsapp_scraper = get_whatsapp_scraper()
        
        if request.method == 'GET':
            # Webhook verification
            mode = request.args.get('hub.mode')
            token = request.args.get('hub.verify_token')
            challenge = request.args.get('hub.challenge')
            
            verification_result = whatsapp_scraper.verify_webhook(mode, token, challenge)
            if verification_result:
                return verification_result
            else:
                return 'Verification failed', 403
        
        elif request.method == 'POST':
            # Handle incoming webhook data
            webhook_data = request.get_json()
            
            if webhook_data:
                processed_data = whatsapp_scraper.handle_webhook(webhook_data)
                
                # Store processed messages in database if needed
                for message in processed_data.get('processed_messages', []):
                    try:
                        # You could store WhatsApp messages here
                        # Note: This requires proper business account setup
                        pass
                    except Exception as store_error:
                        print(f"Error storing WhatsApp message: {store_error}")
                
                return jsonify({
                    'status': 'success',
                    'processed': processed_data['message_count']
                })
            
            return jsonify({'status': 'no_data'})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@scraping_bp.route('/health-check', methods=['GET'])
def health_check():
    """Health check for scraping services"""
    try:
        # Check Telegram
        telegram_status = {
            'available': False,
            'api_connected': False,
            'rate_limit': '30 requests/minute',
            'last_check': datetime.now().isoformat(),
            'error': None
        }
        
        try:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                telegram_scraper = loop.run_until_complete(get_telegram_scraper())
                initialized = loop.run_until_complete(telegram_scraper.initialize())
                telegram_status['available'] = True
                telegram_status['api_connected'] = initialized
            finally:
                loop.close()
        except Exception as telegram_error:
            telegram_status['error'] = str(telegram_error)
        
        # Check Instagram
        instagram_status = {
            'available': False,
            'api_connected': False,
            'rate_limit': '200 requests/hour',
            'last_check': datetime.now().isoformat(),
            'error': None
        }
        
        try:
            instagram_scraper = InstagramScraperService()
            initialized = instagram_scraper.initialize()
            instagram_status['available'] = True
            instagram_status['api_connected'] = initialized
        except Exception as instagram_error:
            instagram_status['error'] = str(instagram_error)
        
        # Check WhatsApp
        whatsapp_status = {
            'available': False,
            'api_connected': False,
            'rate_limit': 'Business API limits',
            'last_check': datetime.now().isoformat(),
            'error': None
        }
        
        try:
            whatsapp_scraper = get_whatsapp_scraper()
            initialized = whatsapp_scraper.initialize()
            whatsapp_status['available'] = True
            whatsapp_status['api_connected'] = initialized
        except Exception as whatsapp_error:
            whatsapp_status['error'] = str(whatsapp_error)
        
        status = {
            'telegram': telegram_status,
            'instagram': instagram_status,
            'whatsapp': whatsapp_status,
            'overall_health': {
                'total_services': 3,
                'available_services': sum([
                    telegram_status['available'],
                    instagram_status['available'],
                    whatsapp_status['available']
                ]),
                'connected_services': sum([
                    telegram_status['api_connected'],
                    instagram_status['api_connected'],
                    whatsapp_status['api_connected']
                ])
            }
        }
        
        return jsonify(status)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
